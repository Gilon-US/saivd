import {GetObjectCommand, ListObjectsV2Command} from "@aws-sdk/client-s3";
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
  original_thumbnail_url?: string | null;
  processed_thumbnail_url?: string | null;
  status?: string | null;
  normalization_status?: string | null;
  source_display_aspect?: number | null;
  original_purged_at?: string | null;
  location_lat?: number | null;
  location_lng?: number | null;
};

export type PurgeImageRow = {
  original_url?: string | null;
  processed_url?: string | null;
};

export type ListedObject = {
  key: string;
  size: number;
};

function addKey(keys: Set<string>, ref: string | null | undefined) {
  const key = storageKeyFromRef(ref);
  if (key) keys.add(key);
}

export function videoProcessingComplete(video: PurgeVideoRow): boolean {
  if (video.normalization_status !== "completed") return false;
  if (!storageKeyFromRef(video.normalized_url)) return false;
  if (video.status !== "processed") return false;
  if (!storageKeyFromRef(video.processed_url)) return false;
  return true;
}

export function originalPurgeEligible(video: PurgeVideoRow): boolean {
  if (!videoProcessingComplete(video)) return false;
  const originalKey = storageKeyFromRef(video.original_url);
  const normalizedKey = storageKeyFromRef(video.normalized_url);
  if (!originalKey || !normalizedKey || originalKey === normalizedKey) return false;
  return true;
}

export function videoNeedsMetadataBackfill(video: PurgeVideoRow): boolean {
  const hasAspect = typeof video.source_display_aspect === "number" && video.source_display_aspect > 0;
  const hasDescription = typeof video.description === "string" && video.description.trim().length > 0;
  const hasLocation = typeof video.location_lat === "number" && typeof video.location_lng === "number";
  return !hasAspect || !hasDescription || !hasLocation;
}

export function keepKeysForUser(videos: PurgeVideoRow[], images: PurgeImageRow[]): Set<string> {
  const keep = new Set<string>();
  for (const video of videos) {
    addKey(keep, video.normalized_url);
    addKey(keep, video.processed_url);
    addKey(keep, video.original_thumbnail_url);
    addKey(keep, video.processed_thumbnail_url);
    if (!videoProcessingComplete(video)) addKey(keep, video.original_url);
  }
  for (const image of images) {
    addKey(keep, image.original_url);
    addKey(keep, image.processed_url);
  }
  return keep;
}

export function leftoverObjects(objects: ListedObject[], keep: Set<string>): ListedObject[] {
  return objects.filter((object) => !keep.has(object.key));
}

async function readObjectBytes(key: string): Promise<Uint8Array | null> {
  try {
    const object = await wasabiClient.send(new GetObjectCommand({Bucket: WASABI_BUCKET, Key: key}));
    if (!object.Body) return null;
    return await object.Body.transformToByteArray();
  } catch {
    return null;
  }
}

export async function listPrefixObjects(prefix: string): Promise<ListedObject[]> {
  const objects: ListedObject[] = [];
  let token: string | undefined;
  do {
    const page = await wasabiClient.send(
      new ListObjectsV2Command({
        Bucket: WASABI_BUCKET,
        Prefix: prefix,
        ContinuationToken: token,
      }),
    );
    for (const obj of page.Contents ?? []) {
      if (!obj.Key) continue;
      objects.push({key: obj.Key, size: obj.Size ?? 0});
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return objects;
}

export async function listUserMediaObjects(userId: string): Promise<ListedObject[]> {
  const [videos, images] = await Promise.all([
    listPrefixObjects(`videos/${userId}/`),
    listPrefixObjects(`images/${userId}/`),
  ]);
  return [...videos, ...images];
}

export async function originalObjectBytes(video: PurgeVideoRow): Promise<number | null> {
  const key = storageKeyFromRef(video.original_url);
  if (!key) return null;
  return storedObjectBytes(key);
}

async function aspectFromNormalized(video: PurgeVideoRow): Promise<number | null> {
  const key = storageKeyFromRef(video.normalized_url);
  if (!key) return null;
  const bytes = await readObjectBytes(key);
  if (!bytes) return null;
  return displayAspectFromIsoBmff(bytes);
}

export async function backfillVideoFromOriginal(video: PurgeVideoRow): Promise<{
  description: string | null;
  source_display_aspect: number | null;
  location_lat: number | null;
  location_lng: number | null;
} | null> {
  try {
    const storedAspect =
      typeof video.source_display_aspect === "number" && video.source_display_aspect > 0
        ? video.source_display_aspect
        : null;
    const currentDescription = typeof video.description === "string" ? video.description : null;
    const storedLat = typeof video.location_lat === "number" ? video.location_lat : null;
    const storedLng = typeof video.location_lng === "number" ? video.location_lng : null;

    if (!videoNeedsMetadataBackfill(video)) {
      return {
        description: currentDescription,
        source_display_aspect: storedAspect,
        location_lat: storedLat,
        location_lng: storedLng,
      };
    }

    const originalKey = storageKeyFromRef(video.original_url);
    const originalBytes =
      originalKey && (await storedObjectBytes(originalKey)) != null ? await readObjectBytes(originalKey) : null;

    let description = currentDescription;
    let lat = storedLat;
    let lng = storedLng;
    let probedAspect: number | null = null;

    if (originalBytes) {
      const info = await readOriginalMediaInfo(originalBytes, "video");
      if (info.lat == null && storedLat != null && storedLng != null) {
        info.lat = storedLat;
        info.lng = storedLng;
      }
      const line = formatCreatedLine(info);
      const nextDescription = line ? descriptionWithCreatedLine(currentDescription, line) : currentDescription;
      if (!nextDescription || nextDescription.length <= 2000) description = nextDescription ?? currentDescription;
      lat = info.lat ?? storedLat;
      lng = info.lng ?? storedLng;
      probedAspect = displayAspectFromIsoBmff(originalBytes);
    }

    const source_display_aspect = probedAspect ?? storedAspect ?? (await aspectFromNormalized(video));
    return {
      description: description ?? null,
      source_display_aspect,
      location_lat: lat,
      location_lng: lng,
    };
  } catch (error) {
    console.error("Could not backfill video from original", {videoId: video.id, error});
    return null;
  }
}

export async function purgeOriginalObject(video: PurgeVideoRow): Promise<{deleted: boolean; bytes: number}> {
  const originalKey = storageKeyFromRef(video.original_url);
  const normalizedKey = storageKeyFromRef(video.normalized_url);
  if (!originalKey || !normalizedKey || originalKey === normalizedKey) return {deleted: false, bytes: 0};
  const bytes = (await storedObjectBytes(originalKey)) ?? 0;
  if (bytes <= 0 && (await storedObjectBytes(originalKey)) == null) return {deleted: false, bytes: 0};
  await deleteStoredObject(originalKey);
  const gone = (await storedObjectBytes(originalKey)) == null;
  return {deleted: gone, bytes: gone ? bytes : 0};
}

export async function deleteListedObject(object: ListedObject): Promise<boolean> {
  await deleteStoredObject(object.key);
  return (await storedObjectBytes(object.key)) == null;
}
