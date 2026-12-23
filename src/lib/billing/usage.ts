import {HeadObjectCommand, ListObjectsV2Command} from "@aws-sdk/client-s3";
import {wasabiClient, WASABI_BUCKET} from "@/lib/wasabi";
import {createServiceRoleClient} from "@/utils/supabase/service";
import {getUserQrCodeKey} from "@/lib/qr-codes";
import {creatorStoragePrefixes, storageKeyFromRef} from "@/lib/billing/keys";

async function listPrefixBytes(prefix: string): Promise<{bytes: number; keys: Set<string>}> {
  const keys = new Set<string>();
  let bytes = 0;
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
      keys.add(obj.Key);
      bytes += obj.Size ?? 0;
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return {bytes, keys};
}

async function headBytes(key: string): Promise<number> {
  try {
    const head = await wasabiClient.send(new HeadObjectCommand({Bucket: WASABI_BUCKET, Key: key}));
    return head.ContentLength ?? 0;
  } catch {
    return 0;
  }
}

export async function measureLocalStorageBytes(userId: string): Promise<number> {
  const seen = new Set<string>();
  let bytes = 0;
  for (const prefix of creatorStoragePrefixes(userId)) {
    const listed = await listPrefixBytes(prefix);
    bytes += listed.bytes;
    listed.keys.forEach((key) => seen.add(key));
  }

  const svc = createServiceRoleClient();
  const [{data: profile}, {data: videos}, {data: images}] = await Promise.all([
    svc.from("profiles").select("numeric_user_id").eq("id", userId).maybeSingle(),
    svc.from("videos").select("original_url, processed_url, normalized_url, original_thumbnail_url, processed_thumbnail_url").eq("user_id", userId),
    svc.from("images").select("original_url, processed_url").eq("user_id", userId),
  ]);

  const extraKeys = new Set<string>();
  for (const video of videos ?? []) {
    for (const ref of [video.original_url, video.processed_url, video.normalized_url, video.original_thumbnail_url, video.processed_thumbnail_url]) {
      const key = storageKeyFromRef(ref);
      if (key && !seen.has(key)) extraKeys.add(key);
    }
  }
  for (const image of images ?? []) {
    for (const ref of [image.original_url, image.processed_url]) {
      const key = storageKeyFromRef(ref);
      if (key && !seen.has(key)) extraKeys.add(key);
    }
  }
  if (profile?.numeric_user_id) extraKeys.add(getUserQrCodeKey(profile.numeric_user_id));

  for (const key of extraKeys) {
    if (seen.has(key)) continue;
    bytes += await headBytes(key);
    seen.add(key);
  }
  return bytes;
}

export async function measureLinkedViewerBytes(creatorId: string): Promise<number> {
  const viewer = (process.env.NEXT_PUBLIC_SAIVD_VIEWER_URL || "").replace(/\/+$/, "");
  const secret = process.env.BILLING_INTERNAL_SECRET || "";
  if (!viewer || !secret) {
    throw new Error("viewer_usage_unconfigured");
  }
  const response = await fetch(`${viewer}/api/internal/storage-usage`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${secret}`,
    },
    body: JSON.stringify({creatorId}),
    cache: "no-store",
  });
  if (response.status === 404) return 0;
  if (!response.ok) throw new Error("viewer_usage_unavailable");
  const body = (await response.json()) as {success?: boolean; data?: {bytes?: number}};
  if (!body.success || typeof body.data?.bytes !== "number") throw new Error("viewer_usage_unavailable");
  return body.data.bytes;
}

export async function measureCreatorTotalBytes(creatorId: string): Promise<{localBytes: number; viewerBytes: number; totalBytes: number}> {
  const localBytes = await measureLocalStorageBytes(creatorId);
  const viewerBytes = await measureLinkedViewerBytes(creatorId);
  return {localBytes, viewerBytes, totalBytes: localBytes + viewerBytes};
}
