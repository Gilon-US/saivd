import {GetObjectCommand} from "@aws-sdk/client-s3";
import {NextRequest, NextResponse} from "next/server";
import {
  descriptionWithCreatedLine,
  formatCreatedLine,
  readOriginalMediaInfo,
} from "@/lib/original-media-info";
import {storedObjectBytes} from "@/lib/billing/stored-object";
import {wasabiClient, WASABI_BUCKET} from "@/lib/wasabi";
import {extractKeyFromUrl} from "@/lib/wasabi-urls";
import {createClient} from "@/utils/supabase/server";

export const runtime = "nodejs";

function storageKey(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.startsWith("http")) return extractKeyFromUrl(value);
  return value;
}

async function readObject(key: string): Promise<Buffer> {
  const object = await wasabiClient.send(new GetObjectCommand({Bucket: WASABI_BUCKET, Key: key}));
  if (!object.Body) throw new Error("missing body");
  const bytes = await object.Body.transformToByteArray();
  return Buffer.from(bytes);
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: {user},
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({success: false, error: {code: "unauthorized", message: "Authentication required"}}, {status: 401});
  }

  const body = (await request.json().catch(() => null)) as {kind?: string; id?: string} | null;
  if (!body || (body.kind !== "video" && body.kind !== "image") || typeof body.id !== "string") {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "kind and id are required"}}, {status: 400});
  }

  const table = body.kind === "video" ? "videos" : "images";
  type MediaRow = {
    id: string;
    user_id: string;
    original_url: string | null;
    original_purged_at?: string | null;
  };
  let row: MediaRow | null = null;
  if (body.kind === "video") {
    const initial = await supabase
      .from("videos")
      .select("id, user_id, original_url, original_purged_at")
      .eq("id", body.id)
      .maybeSingle();
    if (initial.error) {
      const fallback = await supabase
        .from("videos")
        .select("id, user_id, original_url")
        .eq("id", body.id)
        .maybeSingle();
      row = fallback.data;
    } else {
      row = initial.data;
    }
  } else {
    const initial = await supabase
      .from("images")
      .select("id, user_id, original_url")
      .eq("id", body.id)
      .maybeSingle();
    row = initial.data;
  }
  if (!row || row.user_id !== user.id) {
    return NextResponse.json({success: false, error: {code: "not_found", message: "Work not found"}}, {status: 404});
  }
  const {data: descriptionRow} = await supabase.from(table).select("description").eq("id", body.id).maybeSingle();
  const {data: locationRow} = await supabase.from(table).select("location_lat, location_lng").eq("id", body.id).maybeSingle();
  const currentDescription = typeof descriptionRow?.description === "string" ? descriptionRow.description : null;
  const storedLat = typeof locationRow?.location_lat === "number" ? locationRow.location_lat : null;
  const storedLng = typeof locationRow?.location_lng === "number" ? locationRow.location_lng : null;

  if (body.kind === "video" && "original_purged_at" in row && row.original_purged_at) {
    return NextResponse.json(
      {success: false, error: {code: "invalid_data", message: "The original file is no longer stored"}},
      {status: 404},
    );
  }

  const key = storageKey(row.original_url);
  if (!key) {
    return NextResponse.json(
      {success: false, error: {code: "invalid_data", message: "The original file is not available"}},
      {status: 404},
    );
  }
  if ((await storedObjectBytes(key)) == null) {
    return NextResponse.json(
      {success: false, error: {code: "invalid_data", message: "The original file is no longer stored"}},
      {status: 404},
    );
  }

  let file: Buffer;
  try {
    file = await readObject(key);
  } catch {
    return NextResponse.json(
      {success: false, error: {code: "not_found", message: "The original file could not be read"}},
      {status: 404},
    );
  }

  const info = await readOriginalMediaInfo(file, body.kind);
  if (info.lat == null && storedLat != null && storedLng != null) {
    info.lat = storedLat;
    info.lng = storedLng;
  }

  const line = formatCreatedLine(info);
  if (!line) {
    return NextResponse.json(
      {success: false, error: {code: "invalid_data", message: "The original file has no creation date, time, or location"}},
      {status: 422},
    );
  }

  const description = descriptionWithCreatedLine(currentDescription, line);
  if (description.length > 2000) {
    return NextResponse.json(
      {success: false, error: {code: "validation_error", message: "Description must be 2000 characters or fewer"}},
      {status: 400},
    );
  }

  const {data, error} = await supabase
    .from(table)
    .update({description})
    .eq("id", body.id)
    .eq("user_id", user.id)
    .select("id, description")
    .single();
  if (error || !data) {
    const missingDescription = typeof error?.message === "string" && error.message.toLowerCase().includes("description");
    return NextResponse.json(
      {success: false, error: {code: "server_error", message: missingDescription ? "Description cannot be saved yet" : "Could not save media information"}},
      {status: 500},
    );
  }
  return NextResponse.json({success: true, data});
}
