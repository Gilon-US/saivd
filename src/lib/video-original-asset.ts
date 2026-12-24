import {extractKeyFromUrl} from "@/lib/wasabi-urls";
import {storedObjectBytes} from "@/lib/billing/stored-object";

export type VideoAssetRow = {
  original_url?: string | null;
  normalized_url?: string | null;
  original_purged_at?: string | null;
  filename?: string | null;
};

export function storageKeyFromRef(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.startsWith("http")) return extractKeyFromUrl(value);
  return value;
}

export function normalizedDownloadFilename(filename: string | null | undefined): string {
  const base = (filename || "video").trim() || "video";
  return base.replace(/\.[^.]+$/, "") + ".mp4";
}

export async function originalObjectPresent(video: VideoAssetRow): Promise<boolean> {
  if (video.original_purged_at) return false;
  const key = storageKeyFromRef(video.original_url);
  if (!key) return false;
  return (await storedObjectBytes(key)) != null;
}

export async function resolveUploadDownloadAsset(video: VideoAssetRow): Promise<{
  key: string;
  source: "original" | "normalized";
  downloadFilename: string;
} | null> {
  const originalKey = storageKeyFromRef(video.original_url);
  const normalizedKey = storageKeyFromRef(video.normalized_url);
  const originalName = (video.filename || "video").trim() || "video";

  if (originalKey && (await originalObjectPresent(video))) {
    return {key: originalKey, source: "original", downloadFilename: originalName};
  }
  if (normalizedKey) {
    return {
      key: normalizedKey,
      source: "normalized",
      downloadFilename: normalizedDownloadFilename(originalName),
    };
  }
  if (originalKey) {
    return {key: originalKey, source: "original", downloadFilename: originalName};
  }
  return null;
}
