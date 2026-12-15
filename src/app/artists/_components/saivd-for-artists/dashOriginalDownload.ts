import { downloadBlob } from "@/lib/download-blob";
import { imageOriginalDownloadUrl } from "@/lib/image-verification-url";

const MIME_TYPE_LABELS: Record<string, string> = {
  "image/jpeg": "JPEG",
  "image/jpg": "JPEG",
  "image/png": "PNG",
  "image/webp": "WEBP",
  "image/gif": "GIF",
  "image/heic": "HEIC",
  "image/heif": "HEIF",
  "image/tiff": "TIFF",
  "image/tif": "TIFF",
  "image/bmp": "BMP",
  "video/mp4": "MP4",
  "video/quicktime": "MOV",
  "video/webm": "WEBM",
};

const EXT_TYPE_LABELS: Record<string, string> = {
  jpg: "JPEG",
  jpeg: "JPEG",
  png: "PNG",
  webp: "WEBP",
  gif: "GIF",
  heic: "HEIC",
  heif: "HEIF",
  tif: "TIFF",
  tiff: "TIFF",
  bmp: "BMP",
  mp4: "MP4",
  mov: "MOV",
  webm: "WEBM",
};

/** Short type label for "Download {TYPE}" (e.g. JPEG, PNG). */
export function downloadTypeLabel(
  contentType: string | null | undefined,
  filename: string,
): string {
  const mime = (contentType || "").toLowerCase().split(";")[0]?.trim() ?? "";
  if (mime && MIME_TYPE_LABELS[mime]) return MIME_TYPE_LABELS[mime];
  const ext = filename.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
  if (ext && EXT_TYPE_LABELS[ext]) return EXT_TYPE_LABELS[ext];
  if (ext) return ext.toUpperCase();
  return "file";
}

/** Fetch the artist's original image bytes and save with the original filename. */
export async function downloadOriginalImageFile(imageId: string, filename: string): Promise<void> {
  const response = await fetch(imageOriginalDownloadUrl(imageId), { credentials: "include" });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(
      (data as { error?: { message?: string } })?.error?.message || "Failed to download original file",
    );
  }
  const name = filename.trim() || "image";
  downloadBlob(await response.blob(), name);
}
