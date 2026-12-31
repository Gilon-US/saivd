import {NextRequest, NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {createServiceRoleClient} from "@/utils/supabase/service";
import {isPremiumActive} from "@/lib/plan";
import {refuseIfOverQuota} from "@/lib/billing/quota";
import {
  asWatermarkedMp4Filename,
  imageReadyForGallery,
  publicBatchItem,
  resolveStorageKey,
  videoReadyForGallery,
} from "@/lib/gallery-transfer";

async function requirePremiumUser() {
  const supabase = await createClient();
  const {
    data: {user},
  } = await supabase.auth.getUser();
  if (!user) {
    return {error: NextResponse.json({success: false, error: {code: "unauthorized", message: "Authentication required"}}, {status: 401})};
  }
  const svc = createServiceRoleClient();
  const {data: profile} = await svc.from("profiles").select("plan, plan_ends_at").eq("id", user.id).maybeSingle();
  if (!isPremiumActive(profile)) {
    return {error: NextResponse.json({success: false, error: {code: "premium_required", message: "Premium is required"}}, {status: 403})};
  }
  return {user, supabase};
}

async function loadOpenBatch(userId: string) {
  const svc = createServiceRoleClient();
  const {data: batch} = await svc
    .from("gallery_transfer_batches")
    .select("id, status, created_at, approved_at, finished_at")
    .eq("created_by", userId)
    .in("status", ["waiting", "copying"])
    .order("created_at", {ascending: false})
    .limit(1)
    .maybeSingle();
  if (!batch) return null;
  const {data: items} = await svc
    .from("gallery_transfer_items")
    .select("id, video_id, image_id, filename, filesize, content_type, status, error")
    .eq("batch_id", batch.id)
    .order("filename");
  return {batch, items: items ?? []};
}

export async function GET() {
  const auth = await requirePremiumUser();
  if ("error" in auth && auth.error) return auth.error;
  const open = await loadOpenBatch(auth.user.id);
  if (!open) return NextResponse.json({success: true, data: {batch: null}});
  return NextResponse.json({
    success: true,
    data: {
      batch: {
        id: open.batch.id,
        status: open.batch.status,
        items: open.items.map(publicBatchItem),
      },
    },
  });
}

export async function POST(request: NextRequest) {
  const auth = await requirePremiumUser();
  if ("error" in auth && auth.error) return auth.error;
  const {user, supabase} = auth;

  const body = (await request.json().catch(() => null)) as {video_ids?: unknown; image_ids?: unknown} | null;
  const videoIds = Array.isArray(body?.video_ids) ? body.video_ids.filter((id): id is string => typeof id === "string" && id.trim() !== "") : [];
  const imageIds = Array.isArray(body?.image_ids) ? body.image_ids.filter((id): id is string => typeof id === "string" && id.trim() !== "") : [];
  if (videoIds.length + imageIds.length === 0) {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "Select at least one watermarked item"}}, {status: 400});
  }

  const open = await loadOpenBatch(user.id);
  if (open?.batch.status === "copying") {
    return NextResponse.json(
      {success: false, error: {code: "busy", message: "A gallery copy is already running"}},
      {status: 409},
    );
  }

  const items: Array<Record<string, unknown>> = [];
  let totalBytes = 0;

  if (videoIds.length) {
    const {data: videos, error} = await supabase
      .from("videos")
      .select("id, filename, filesize, content_type, processed_url, status, source_display_aspect, title, description")
      .eq("user_id", user.id)
      .in("id", videoIds);
    if (error) {
      return NextResponse.json({success: false, error: {code: "server_error", message: "Failed to load videos"}}, {status: 500});
    }
    if ((videos ?? []).length !== videoIds.length) {
      return NextResponse.json({success: false, error: {code: "not_found", message: "One or more videos were not found"}}, {status: 404});
    }
    for (const video of videos ?? []) {
      if (!videoReadyForGallery(video)) {
        return NextResponse.json(
          {success: false, error: {code: "not_ready", message: "Only watermarked videos can be sent to the gallery"}},
          {status: 400},
        );
      }
      const storageKey = resolveStorageKey(video.processed_url);
      if (!storageKey) {
        return NextResponse.json({success: false, error: {code: "invalid_data", message: "A selected video has no watermarked file"}}, {status: 400});
      }
      const filesize = video.filesize ?? 0;
      totalBytes += filesize;
      items.push({
        video_id: video.id,
        filename: asWatermarkedMp4Filename(video.filename),
        filesize,
        content_type: "video/mp4",
        storage_key: storageKey,
        source_display_aspect: video.source_display_aspect ?? null,
        title: video.title ?? null,
        description: video.description ?? null,
      });
    }
  }

  if (imageIds.length) {
    const {data: images, error} = await supabase
      .from("images")
      .select("id, filename, file_size, content_type, processed_url, status, title, description")
      .eq("user_id", user.id)
      .in("id", imageIds);
    if (error) {
      return NextResponse.json({success: false, error: {code: "server_error", message: "Failed to load images"}}, {status: 500});
    }
    if ((images ?? []).length !== imageIds.length) {
      return NextResponse.json({success: false, error: {code: "not_found", message: "One or more images were not found"}}, {status: 404});
    }
    for (const image of images ?? []) {
      if (!imageReadyForGallery(image)) {
        return NextResponse.json(
          {success: false, error: {code: "not_ready", message: "Only watermarked images can be sent to the gallery"}},
          {status: 400},
        );
      }
      const storageKey = resolveStorageKey(image.processed_url);
      if (!storageKey) {
        return NextResponse.json({success: false, error: {code: "invalid_data", message: "A selected image has no watermarked file"}}, {status: 400});
      }
      const filesize = image.file_size ?? 0;
      totalBytes += filesize;
      items.push({
        image_id: image.id,
        filename: image.filename,
        filesize,
        content_type: image.content_type ?? "image/png",
        storage_key: storageKey,
        title: image.title ?? null,
        description: image.description ?? null,
      });
    }
  }

  const quotaError = await refuseIfOverQuota(user.id, totalBytes);
  if (quotaError) return quotaError;

  const svc = createServiceRoleClient();
  if (open?.batch.status === "waiting") {
    await svc.from("gallery_transfer_batches").update({status: "cancelled", finished_at: new Date().toISOString()}).eq("id", open.batch.id);
  }

  const {data: batch, error: batchError} = await svc
    .from("gallery_transfer_batches")
    .insert({created_by: user.id, status: "waiting"})
    .select("id, status")
    .single();
  if (batchError || !batch) {
    return NextResponse.json({success: false, error: {code: "server_error", message: "Failed to save the gallery transfer"}}, {status: 500});
  }

  const {error: itemsError} = await svc.from("gallery_transfer_items").insert(items.map((item) => ({...item, batch_id: batch.id})));
  if (itemsError) {
    await svc.from("gallery_transfer_batches").update({status: "cancelled", finished_at: new Date().toISOString()}).eq("id", batch.id);
    return NextResponse.json({success: false, error: {code: "server_error", message: "Failed to save the selected media"}}, {status: 500});
  }

  return NextResponse.json({
    success: true,
    data: {batch: {id: batch.id, status: batch.status, item_count: items.length}},
  });
}
