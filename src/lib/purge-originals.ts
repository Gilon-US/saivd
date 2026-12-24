import {GetObjectCommand} from "@aws-sdk/client-s3";
import {wasabiClient, WASABI_BUCKET} from "@/lib/wasabi";
import {deleteStoredObject, storedObjectBytes} from "@/lib/billing/stored-object";
import {
  descriptionWithCreatedLine,
  formatCreatedLine,
  readOriginalMediaInfo,
} from "@/lib/original-media-info";
import {displayAspectFromIsoBmff} from "@/lib/iso-bmff-display";
import {storageKeyFromRef} from "@/lib/video-original-asset";

export type PurgeVideoRow = {
  id: string;
  user_id: string;
  filename?: string | null;
  description?: string | null;
  original_url?: string | null;
  normalized_url?: string | null;
  processed_url?: string | null;
  status?: string | null;
  normalization_status?: string | null;
  source_display_aspect?: number | null;
  original_purged_at?: string | null;
  location_lat?: number | null;
  location_lng?: number | null;
};

export function originalPurgeEligible(video: PurgeVideoRow): boolean {
  if (video.original_purged_at) return false;
  if (video.normalization_status !== "completed") return false;
  if (!storageKeyFromRef(video.normalized_url)) return false;
  if (video.status !== "processed") return false;
  if (!storageKeyFromRef(video.processed_url)) return false;
  if (!storageKeyFromRef(video.original_url)) return false;
  return true;
}

async function readOriginalBytes(key: string): Promise<Uint8Array | null> {
  try {
    const object = await wasabiClient.send(new GetObjectCommand({Bucket: WASABI_BUCKET, Key: key}));
    if (!object.Body) return null;
    return await object.Body.transformToByteArray();
  } catch {
    return null;
  }
}

export async function backfillVideoFromOriginal(video: PurgeVideoRow): Promise<{
  description: string | null;
  source_display_aspect: number | null;
  location_lat: number | null;
  location_lng: number | null;
} | null> {
  try {
    const key = storageKeyFromRef(video.original_url);
    if (!key) return null;
    if ((await storedObjectBytes(key)) == null) return null;
    const bytes = await readOriginalBytes(key);
    if (!bytes) return null;

    const info = await readOriginalMediaInfo(bytes, "video");
    if (info.lat == null && typeof video.location_lat === "number" && typeof video.location_lng === "number") {
      info.lat = video.location_lat;
      info.lng = video.location_lng;
    }
    const line = formatCreatedLine(info);
    const currentDescription = typeof video.description === "string" ? video.description : null;
    const description = line ? descriptionWithCreatedLine(currentDescription, line) : currentDescription;
    if (description && description.length > 2000) return null;

    const probedAspect = displayAspectFromIsoBmff(bytes);
    const storedAspect =
      typeof video.source_display_aspect === "number" && video.source_display_aspect > 0
        ? video.source_display_aspect
        : null;

    return {
      description: description ?? null,
      source_display_aspect: probedAspect ?? storedAspect,
      location_lat: info.lat,
      location_lng: info.lng,
    };
  } catch (error) {
    console.error("Could not backfill video from original", {videoId: video.id, error});
    return null;
  }
}

export async function purgeOriginalObject(video: PurgeVideoRow): Promise<boolean> {
  const originalKey = storageKeyFromRef(video.original_url);
  const normalizedKey = storageKeyFromRef(video.normalized_url);
  if (!originalKey || !normalizedKey || originalKey === normalizedKey) return false;
  await deleteStoredObject(originalKey);
  return (await storedObjectBytes(originalKey)) == null;
}
