import {createHash} from "crypto";
import {GetObjectCommand, PutObjectCommand} from "@aws-sdk/client-s3";
import {NextRequest, NextResponse} from "next/server";
import {beginEnvelope, envelopeKek, PlaintextChunker, saivdDownloadName, wrapContentKey, type EnvelopeVersion} from "@/lib/saivd-envelope";
import {wasabiClient, WASABI_BUCKET} from "@/lib/wasabi";
import {extractKeyFromUrl} from "@/lib/wasabi-urls";
import {createClient} from "@/utils/supabase/server";

export const runtime = "nodejs";

function asBytes(chunk: unknown): Uint8Array {
  if (chunk instanceof Uint8Array) return chunk;
  if (typeof chunk === "string") return new TextEncoder().encode(chunk);
  throw new Error("Unexpected storage chunk");
}

function storageKey(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.startsWith("http")) return extractKeyFromUrl(value);
  return value;
}

export async function GET(request: NextRequest, context: {params: Promise<{id: string}>}) {
  try {
    const {id: imageId} = await context.params;
    const variant = new URL(request.url).searchParams.get("variant");
    if (variant !== "upload" && variant !== "watermarked") {
      return NextResponse.json(
        {success: false, error: {code: "invalid_data", message: "Choose the original upload or the watermarked version"}},
        {status: 400},
      );
    }
    const version: EnvelopeVersion = variant;

    const supabase = await createClient();
    const {data: authData} = await supabase.auth.getUser();
    if (!authData.user) {
      return NextResponse.json(
        {success: false, error: {code: "unauthorized", message: "Authentication required"}},
        {status: 401},
      );
    }

    const {data: image, error} = await supabase
      .from("images")
      .select("id, user_id, filename, original_url, processed_url, status, title, description")
      .eq("id", imageId)
      .eq("user_id", authData.user.id)
      .single();

    if (error || !image) {
      return NextResponse.json({success: false, error: {code: "not_found", message: "Image not found"}}, {status: 404});
    }

    const source = version === "watermarked" ? storageKey(image.processed_url) : storageKey(image.original_url);
    if (!source || (version === "watermarked" && image.status !== "processed")) {
      return NextResponse.json(
        {success: false, error: {code: "invalid_data", message: "That version is not available for download"}},
        {status: 404},
      );
    }

    const object = await wasabiClient.send(new GetObjectCommand({Bucket: WASABI_BUCKET, Key: source}));
    const body = object.Body;
    if (!body || typeof (body as AsyncIterable<unknown>)[Symbol.asyncIterator] !== "function") {
      return NextResponse.json(
        {success: false, error: {code: "server_error", message: "Failed to read the image"}},
        {status: 500},
      );
    }

    const filename = typeof image.filename === "string" && image.filename.trim() ? image.filename : "image.png";
    const session = await beginEnvelope({assetId: imageId, version, filename});
    const kek = envelopeKek();
    const wrapped = await wrapContentKey(session.contentKey, kek.key);
    const chunker = new PlaintextChunker();
    const hash = createHash("sha256");
    const sourceBody = body as AsyncIterable<unknown>;

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          controller.enqueue(session.clearHeader);
          for await (const piece of sourceBody) {
            const bytes = asBytes(piece);
            hash.update(bytes);
            for (const full of chunker.push(bytes)) {
              controller.enqueue(session.pushFramed(full, false));
            }
          }
          const rest = chunker.finish();
          if (rest.length > 0) controller.enqueue(session.pushFramed(rest, false));
          const sha256Bytes = hash.digest();
          const sha256 = sha256Bytes.toString("hex");
          const recordBody = JSON.stringify({
            envelopeId: session.envelopeId,
            assetType: "image",
            assetId: imageId,
            version,
            filename,
            title: image.title ?? null,
            description: image.description ?? null,
            sha256,
            wrappedKey: wrapped.wrappedKey,
            nonce: wrapped.nonce,
            kekId: kek.kekId,
            createdAt: new Date().toISOString(),
          });
          const viewerBucket = process.env.WASABI_VIEWER_ENVELOPE_BUCKET?.trim();
          const recordPuts = [
            wasabiClient.send(
              new PutObjectCommand({
                Bucket: WASABI_BUCKET,
                Key: `envelopes/${authData.user.id}/${session.envelopeId}.json`,
                Body: recordBody,
                ContentType: "application/json",
              }),
            ),
            wasabiClient.send(
              new PutObjectCommand({
                Bucket: WASABI_BUCKET,
                Key: `envelopes/by-id/${session.envelopeId}.json`,
                Body: recordBody,
                ContentType: "application/json",
              }),
            ),
          ];
          if (viewerBucket && viewerBucket !== WASABI_BUCKET) {
            recordPuts.push(
              wasabiClient.send(
                new PutObjectCommand({
                  Bucket: viewerBucket,
                  Key: `envelopes/by-id/${session.envelopeId}.json`,
                  Body: recordBody,
                  ContentType: "application/json",
                }),
              ),
            );
          }
          await Promise.all(recordPuts);
          controller.enqueue(session.pushFramed(new Uint8Array(sha256Bytes), true));
          controller.close();
        } catch (streamError) {
          console.error("Image envelope stream failed", {imageId, version});
          controller.error(streamError);
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${saivdDownloadName(filename, version)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Image envelope download failed", error instanceof Error ? error.name : "error");
    const message = error instanceof Error && error.message === "Envelope key encryption is not configured"
      ? error.message
      : "Failed to prepare the encrypted download";
    return NextResponse.json({success: false, error: {code: "server_error", message}}, {status: 500});
  }
}
