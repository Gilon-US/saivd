import {NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {
  backfillVideoFromOriginal,
  deleteListedObject,
  keepKeysForUser,
  leftoverObjects,
  listUserMediaObjects,
  originalObjectBytes,
  originalPurgeEligible,
  purgeOriginalObject,
  type PurgeImageRow,
  type PurgeVideoRow,
} from "@/lib/purge-originals";
import {storageKeyFromRef} from "@/lib/video-original-asset";

export const runtime = "nodejs";

async function loadUserMedia() {
  const supabase = await createClient();
  const {
    data: {user},
  } = await supabase.auth.getUser();
  if (!user) {
    return {supabase, user: null, videos: [] as PurgeVideoRow[], images: [] as PurgeImageRow[]};
  }

  const [{data: videos, error: videoError}, {data: images, error: imageError}] = await Promise.all([
    supabase.from("videos").select("*").eq("user_id", user.id),
    supabase.from("images").select("original_url, processed_url").eq("user_id", user.id),
  ]);
  if (videoError) throw videoError;
  if (imageError) throw imageError;
  return {
    supabase,
    user,
    videos: (videos ?? []) as PurgeVideoRow[],
    images: (images ?? []) as PurgeImageRow[],
  };
}

async function measureReleasable(userId: string, videos: PurgeVideoRow[], images: PurgeImageRow[]) {
  const eligibleVideos = videos.filter(originalPurgeEligible);
  let originalCount = 0;
  let originalBytes = 0;
  for (const video of eligibleVideos) {
    const bytes = await originalObjectBytes(video);
    if (bytes == null) continue;
    originalCount += 1;
    originalBytes += bytes;
  }

  const keep = keepKeysForUser(videos, images);
  const pendingOriginalKeys = new Set(
    eligibleVideos
      .map((video) => storageKeyFromRef(video.original_url))
      .filter((key): key is string => Boolean(key)),
  );
  const leftovers = leftoverObjects(await listUserMediaObjects(userId), keep).filter(
    (object) => !pendingOriginalKeys.has(object.key),
  );
  const leftoverBytes = leftovers.reduce((sum, object) => sum + object.size, 0);
  return {
    originalCount,
    originalBytes,
    leftoverCount: leftovers.length,
    leftoverBytes,
    releasableBytes: originalBytes + leftoverBytes,
    leftovers,
  };
}

export async function GET() {
  try {
    const {user, videos, images} = await loadUserMedia();
    if (!user) {
      return NextResponse.json(
        {success: false, error: {code: "unauthorized", message: "Authentication required"}},
        {status: 401},
      );
    }
    const measured = await measureReleasable(user.id, videos, images);
    return NextResponse.json({
      success: true,
      data: {
        eligible: measured.originalCount,
        leftovers: measured.leftoverCount,
        originalBytes: measured.originalBytes,
        leftoverBytes: measured.leftoverBytes,
        releasableBytes: measured.releasableBytes,
        purged: videos.filter((video) => Boolean(video.original_purged_at)).length,
        total: videos.length,
      },
    });
  } catch (error) {
    console.error("Error listing purgeable originals:", error);
    return NextResponse.json(
      {success: false, error: {code: "server_error", message: "Could not list originals"}},
      {status: 500},
    );
  }
}

export async function POST() {
  try {
    const {supabase, user, videos, images} = await loadUserMedia();
    if (!user) {
      return NextResponse.json(
        {success: false, error: {code: "unauthorized", message: "Authentication required"}},
        {status: 401},
      );
    }

    const skipped: {id: string; reason: string}[] = [];
    let purged = 0;
    let originalBytesReleased = 0;

    for (const video of videos.filter(originalPurgeEligible)) {
      try {
        const present = await originalObjectBytes(video);
        if (present == null) continue;

        const backfill = await backfillVideoFromOriginal(video);
        if (backfill) {
          const updatePayload: Record<string, unknown> = {
            updated_at: new Date().toISOString(),
          };
          if (backfill.description != null) updatePayload.description = backfill.description;
          if (backfill.source_display_aspect != null) {
            updatePayload.source_display_aspect = backfill.source_display_aspect;
          }
          if (backfill.location_lat != null && backfill.location_lng != null) {
            updatePayload.location_lat = backfill.location_lat;
            updatePayload.location_lng = backfill.location_lng;
          }
          const {error: backfillError} = await supabase
            .from("videos")
            .update(updatePayload)
            .eq("id", video.id)
            .eq("user_id", user.id);
          if (backfillError) {
            console.warn("Could not save purge metadata before deleting original", {
              videoId: video.id,
              backfillError,
            });
          }
        }

        const deleted = await purgeOriginalObject(video);
        if (!deleted.deleted) {
          skipped.push({id: video.id, reason: "delete_failed"});
          continue;
        }

        const {error: markError} = await supabase
          .from("videos")
          .update({
            original_purged_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", video.id)
          .eq("user_id", user.id);
        if (markError) {
          console.warn("Original deleted but original_purged_at could not be saved", {
            videoId: video.id,
            markError,
          });
        }
        purged += 1;
        originalBytesReleased += deleted.bytes;
      } catch (error) {
        console.error("Could not purge original for video", {videoId: video.id, error});
        skipped.push({id: video.id, reason: "purge_error"});
      }
    }

    const keep = keepKeysForUser(videos, images);
    const leftovers = leftoverObjects(await listUserMediaObjects(user.id), keep);
    let leftoversDeleted = 0;
    let leftoverBytesReleased = 0;
    for (const object of leftovers) {
      try {
        const deleted = await deleteListedObject(object);
        if (!deleted) {
          skipped.push({id: object.key, reason: "leftover_delete_failed"});
          continue;
        }
        leftoversDeleted += 1;
        leftoverBytesReleased += object.size;
      } catch (error) {
        console.error("Could not purge leftover object", {key: object.key, error});
        skipped.push({id: object.key, reason: "leftover_purge_error"});
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        eligible: purged + skipped.filter((item) => item.reason === "delete_failed" || item.reason === "purge_error").length,
        purged,
        leftoversDeleted,
        originalBytesReleased,
        leftoverBytesReleased,
        bytesReleased: originalBytesReleased + leftoverBytesReleased,
        skipped,
      },
    });
  } catch (error) {
    console.error("Error purging originals:", error);
    return NextResponse.json(
      {success: false, error: {code: "server_error", message: "Could not purge originals"}},
      {status: 500},
    );
  }
}
