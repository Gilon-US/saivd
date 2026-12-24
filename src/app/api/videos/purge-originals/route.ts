import {NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {
  backfillVideoFromOriginal,
  originalPurgeEligible,
  purgeOriginalObject,
  type PurgeVideoRow,
} from "@/lib/purge-originals";

export const runtime = "nodejs";

async function loadUserVideos() {
  const supabase = await createClient();
  const {
    data: {user},
  } = await supabase.auth.getUser();
  if (!user) return {supabase, user: null, videos: [] as PurgeVideoRow[]};

  const {data, error} = await supabase.from("videos").select("*").eq("user_id", user.id);
  if (error) throw error;
  return {supabase, user, videos: (data ?? []) as PurgeVideoRow[]};
}

export async function GET() {
  try {
    const {user, videos} = await loadUserVideos();
    if (!user) {
      return NextResponse.json(
        {success: false, error: {code: "unauthorized", message: "Authentication required"}},
        {status: 401},
      );
    }
    const eligible = videos.filter(originalPurgeEligible).length;
    const purged = videos.filter((video) => Boolean(video.original_purged_at)).length;
    return NextResponse.json({
      success: true,
      data: {eligible, purged, total: videos.length},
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
    const {supabase, user, videos} = await loadUserVideos();
    if (!user) {
      return NextResponse.json(
        {success: false, error: {code: "unauthorized", message: "Authentication required"}},
        {status: 401},
      );
    }

    const eligible = videos.filter(originalPurgeEligible);
    let purged = 0;
    const skipped: {id: string; reason: string}[] = [];

    for (const video of eligible) {
      try {
        const backfill = await backfillVideoFromOriginal(video);
        if (!backfill) {
          skipped.push({id: video.id, reason: "original_unreadable"});
          continue;
        }
        if (backfill.source_display_aspect == null) {
          skipped.push({id: video.id, reason: "missing_display_aspect"});
          continue;
        }

        const updatePayload: Record<string, unknown> = {
          description: backfill.description,
          source_display_aspect: backfill.source_display_aspect,
          updated_at: new Date().toISOString(),
        };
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
          skipped.push({id: video.id, reason: "backfill_failed"});
          continue;
        }

        const deleted = await purgeOriginalObject(video);
        if (!deleted) {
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
      } catch (error) {
        console.error("Could not purge original for video", {videoId: video.id, error});
        skipped.push({id: video.id, reason: "purge_error"});
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        eligible: eligible.length,
        purged,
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
