import {extractKeyFromUrl} from "@/lib/wasabi-urls";

export {imageReadyForGallery, videoReadyForGallery} from "@/lib/gallery-transfer-ready";

export type GalleryTransferBatchStatus = "waiting" | "copying" | "done" | "cancelled";
export type GalleryTransferItemStatus = "waiting" | "copied" | "skipped" | "failed";

export function galleryTransferSecret(): string {
  return (process.env.GALLERY_TRANSFER_INTERNAL_SECRET || process.env.BILLING_INTERNAL_SECRET || "").trim();
}

export function galleryTransferAuthorized(request: {headers: {get(name: string): string | null}}): boolean {
  const secret = galleryTransferSecret();
  const auth = request.headers.get("authorization") || "";
  return Boolean(secret) && auth === `Bearer ${secret}`;
}

export function resolveStorageKey(storageRef: string | null | undefined): string | null {
  if (!storageRef) return null;
  if (storageRef.startsWith("http")) return extractKeyFromUrl(storageRef);
  return storageRef;
}

export function asWatermarkedMp4Filename(filename: string | null | undefined): string {
  const raw = typeof filename === "string" ? filename.trim() : "";
  const stem = (raw.replace(/\.[^/.]+$/, "") || "video").trim() || "video";
  return `${stem}.mp4`;
}

export function publicBatchItem(item: {
  id: string;
  video_id: string | null;
  image_id: string | null;
  filename: string;
  filesize: number;
  content_type: string;
  status: string;
  error: string | null;
}) {
  return {
    id: item.id,
    kind: item.video_id ? "video" : "image",
    filename: item.filename,
    filesize: item.filesize,
    content_type: item.content_type,
    status: item.status,
    error: item.error,
  };
}
