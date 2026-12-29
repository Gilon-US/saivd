/**
 * Normalize Completion Webhook
 *
 * Receives callbacks from the external normalize service (progress and final status).
 * Verifies HMAC signature, updates video normalized_url and normalization_status.
 * Public endpoint - no auth; validation via signature and videoId query param.
 */

import {NextRequest, NextResponse} from "next/server";
import crypto from "crypto";
import {createServiceRoleClient} from "@/utils/supabase/service";
import {enqueueWatermarkForVideo} from "@/lib/enqueue-watermark";

const SIGNATURE_HEADER = "x-signature";

type NormalizeCallbackPayload = {
  status: "processing" | "success" | "failed";
  message?: string;
  input_location?: string;
  output_location?: string;
  job_id?: string;
  width?: number;
  height?: number;
  fps?: number;
  frame_count?: number;
  /** Display aspect ratio (width/height) from source upload, including SAR when present. */
  display_aspect?: number;
};

function verifyNormalizeSignature(
  rawBody: Buffer,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  const received = Buffer.from(signatureHeader, "hex");
  const expectedBuf = Buffer.from(expected, "hex");
  if (received.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(received, expectedBuf);
}

export async function POST(request: NextRequest) {
  try {
    const requestId = `nwh_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const secret = process.env.NORMALIZE_CALLBACK_HMAC_SECRET;
    if (!secret) {
      console.error("[Normalize Webhook] Missing callback secret", {requestId});
      return NextResponse.json(
        { error: "Webhook not configured" },
        { status: 500 }
      );
    }

    const url = new URL(request.url);
    const videoId = url.searchParams.get("videoId");
    if (!videoId || !videoId.trim()) {
      console.warn("[Normalize Webhook] Missing videoId query parameter", {requestId});
      return NextResponse.json(
        { error: "Missing videoId query parameter" },
        { status: 400 }
      );
    }

    const arrayBuffer = await request.arrayBuffer();
    const rawBody = Buffer.from(arrayBuffer);
    const signature = request.headers.get(SIGNATURE_HEADER);
    console.log("[Normalize Webhook] Callback received", {
      requestId,
      videoId: videoId.trim(),
      bodyBytes: rawBody.length,
      hasSignatureHeader: Boolean(signature),
    });

    if (!verifyNormalizeSignature(rawBody, signature, secret)) {
      console.warn("[Normalize Webhook] Rejected: invalid HMAC signature", {
        requestId,
        videoId: videoId.trim(),
      });
      return NextResponse.json(
        { error: "Invalid signature" },
        { status: 401 }
      );
    }

    let payload: NormalizeCallbackPayload;
    try {
      payload = JSON.parse(rawBody.toString("utf-8")) as NormalizeCallbackPayload;
    } catch {
      console.warn("[Normalize Webhook] Invalid JSON body", {
        requestId,
        videoId: videoId.trim(),
      });
      return NextResponse.json({error: "Invalid JSON body"}, {status: 400});
    }

    const {status, message, output_location} = payload;
    console.log("[Normalize Webhook] Parsed callback payload", {
      requestId,
      videoId: videoId.trim(),
      status,
      hasOutputLocation: Boolean(output_location),
      message: message ?? null,
      jobId: payload.job_id ?? null,
    });
    const supabase = createServiceRoleClient();
    const trimmedVideoId = videoId.trim();

    if (status === "processing") {
      const {data: current} = await supabase
        .from("videos")
        .select("normalization_status")
        .eq("id", trimmedVideoId)
        .maybeSingle();
      if (current?.normalization_status === "completed") {
        return NextResponse.json({received: true, ignored: "stale_processing"});
      }
      const {error: updateError} = await supabase
        .from("videos")
        .update({
          normalization_status: "normalizing",
          normalization_message: message ?? null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", trimmedVideoId);

      if (updateError) {
        console.error("[Normalize Webhook] Failed to update progress", {
          requestId,
          videoId,
          updateError,
        });
        return NextResponse.json({error: "Failed to update video"}, {status: 500});
      }
      return NextResponse.json({received: true});
    }

    if (status === "success") {
      if (!output_location || typeof output_location !== "string") {
        return NextResponse.json(
          {error: "Missing output_location for success callback"},
          {status: 400}
        );
      }

      const updatePayload: Record<string, unknown> = {
        normalized_url: output_location,
        normalization_status: "completed",
        normalization_message: null,
        updated_at: new Date().toISOString(),
      };
      const {data: existingAspect} = await supabase
        .from("videos")
        .select("source_display_aspect")
        .eq("id", trimmedVideoId)
        .maybeSingle();
      const storedAspect =
        typeof existingAspect?.source_display_aspect === "number" &&
        Number.isFinite(existingAspect.source_display_aspect) &&
        existingAspect.source_display_aspect > 0
          ? existingAspect.source_display_aspect
          : null;
      if (
        storedAspect == null &&
        typeof payload.display_aspect === "number" &&
        Number.isFinite(payload.display_aspect) &&
        payload.display_aspect > 0
      ) {
        updatePayload.source_display_aspect = payload.display_aspect;
      }
      const {error: updateError} = await supabase
        .from("videos")
        .update(updatePayload)
        .eq("id", trimmedVideoId);

      if (updateError) {
        console.error("[Normalize Webhook] Failed to update on success", {
          requestId,
          videoId,
          updateError,
        });
        return NextResponse.json({error: "Failed to update video"}, {status: 500});
      }

      // Auto-enqueue watermark after successful normalization.
      try {
        const {data: currentVideo, error: fetchError} = await supabase
          .from("videos")
          .select("id, status, processed_url")
          .eq("id", trimmedVideoId)
          .single();

        if (fetchError || !currentVideo) {
          console.error("[Normalize Webhook] Failed to reload video before watermark enqueue", {
            requestId,
            videoId,
            fetchError,
          });
        } else if (currentVideo.status !== "processing" && !currentVideo.processed_url) {
          const enqueueResult = await enqueueWatermarkForVideo(trimmedVideoId);
          if (!enqueueResult.success) {
            console.error("[Normalize Webhook] Failed to enqueue watermark after normalize", {
              requestId,
              videoId,
              code: enqueueResult.code,
              message: enqueueResult.message,
            });
          } else {
            console.log("[Normalize Webhook] Watermark enqueued after normalize", {
              requestId,
              videoId,
              jobId: enqueueResult.jobId ?? "(none)",
            });
          }
        } else {
          console.log("[Normalize Webhook] Skipping watermark enqueue; already processing/processed", {
            requestId,
            videoId,
            status: currentVideo.status,
            hasProcessedUrl: !!currentVideo.processed_url,
          });
        }
      } catch (enqueueError) {
        console.error("[Normalize Webhook] Unexpected error while enqueueing watermark", {
          requestId,
          videoId,
          enqueueError,
        });
      }

      console.log("[Normalize Webhook] Video normalized", {
        requestId,
        videoId,
        output_location,
      });
      return NextResponse.json({received: true});
    }

    if (status === "failed") {
      const {data: current} = await supabase
        .from("videos")
        .select("normalization_status")
        .eq("id", trimmedVideoId)
        .maybeSingle();
      if (current?.normalization_status === "completed") {
        return NextResponse.json({received: true, ignored: "stale_failed"});
      }
      const failMessage =
        message && /service (temporarily )?unavailable/i.test(message)
          ? "Preparation service is temporarily unavailable. Try again."
          : (message ?? "Normalization failed");
      const {error: updateError} = await supabase
        .from("videos")
        .update({
          normalization_status: "failed",
          normalization_message: failMessage,
          updated_at: new Date().toISOString(),
        })
        .eq("id", trimmedVideoId);

      if (updateError) {
        console.error("[Normalize Webhook] Failed to update on failure", {
          requestId,
          videoId,
          updateError,
        });
        return NextResponse.json({error: "Failed to update video"}, {status: 500});
      }
      console.log("[Normalize Webhook] Normalization failed", {
        requestId,
        videoId,
        message: message ?? "(none)",
      });
      return NextResponse.json({received: true});
    }

    return NextResponse.json({received: true});
  } catch (error) {
    console.error("[Normalize Webhook] Unexpected error", error);
    return NextResponse.json({error: "Internal server error"}, {status: 500});
  }
}
