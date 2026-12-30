/**
 * Send to Library is offered only after the sealed copy exists.
 * Video: processed_url set. Image: status "processed" and processed_url set.
 */

export type SendLibraryGate = "ready" | "sealing" | "failed";

type VideoLike = {
  status: string;
  processed_url?: string | null;
  normalization_status?: string | null;
};

type ImageLike = {
  status: string;
  processed_url?: string | null;
};

export function videoSendLibraryGate(video: VideoLike): SendLibraryGate {
  if (video.processed_url) return "ready";
  if (video.status === "failed" || video.normalization_status === "failed") {
    return "failed";
  }
  return "sealing";
}

export function imageSendLibraryGate(
  image: ImageLike,
  sessionPending = false,
): SendLibraryGate {
  if (image.status === "processed" && image.processed_url) return "ready";
  if (sessionPending) return "sealing";
  if (image.status === "failed") return "failed";
  return "sealing";
}
