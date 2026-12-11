/**
 * Dashboard status chips from fields already on video/image records.
 * Does not invent states that are not represented in status / urls.
 */

import { hasWatermarkedCopy } from "./dashLibraryUtils";

export type DashMediaStatus = "watermarked" | "preparing" | "needs_watermark" | "failed";

export type DashMediaStatusMeta = {
  id: DashMediaStatus;
  label: string;
};

const LABELS: Record<DashMediaStatus, string> = {
  watermarked: "Watermarked",
  preparing: "Preparing",
  needs_watermark: "Needs watermark",
  failed: "Failed",
};

export function dashMediaStatusMeta(id: DashMediaStatus): DashMediaStatusMeta {
  return { id, label: LABELS[id] };
}

type VideoLike = {
  status: string;
  processed_url?: string | null;
  normalization_status?: string | null;
};

type ImageLike = {
  status: string;
  processed_url?: string | null;
};

export function videoDashStatus(video: VideoLike): DashMediaStatus {
  if (video.status === "failed" || video.normalization_status === "failed") {
    return "failed";
  }
  if (
    video.status === "processing" ||
    video.normalization_status === "pending" ||
    video.normalization_status === "normalizing"
  ) {
    return "preparing";
  }
  if (hasWatermarkedCopy(video)) return "watermarked";
  return "needs_watermark";
}

/**
 * Image statuses from the record. Optional sessionPending covers in-flight
 * Create watermark when the list row has not flipped yet (already tracked in DashboardScreen).
 */
export function imageDashStatus(
  image: ImageLike,
  sessionPending = false,
): DashMediaStatus {
  if (image.status === "failed") return "failed";
  if (image.status === "processing" || image.status === "pending" || sessionPending) {
    return "preparing";
  }
  if (hasWatermarkedCopy(image)) return "watermarked";
  return "needs_watermark";
}
