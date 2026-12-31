import {NextRequest, NextResponse} from "next/server";
import {createServiceRoleClient} from "@/utils/supabase/service";
import {generatePresignedVideoUrl} from "@/lib/wasabi-urls";
import {refuseIfOverQuota} from "@/lib/billing/quota";
import {galleryTransferAuthorized, publicBatchItem} from "@/lib/gallery-transfer";

const PRESIGN_TTL_SECONDS = 60 * 10;

function unauthorized() {
  return NextResponse.json({success: false, error: {code: "unauthorized", message: "Unauthorized"}}, {status: 401});
}

async function loadBatch(creatorId: string, batchId?: string) {
  const svc = createServiceRoleClient();
  let query = svc
    .from("gallery_transfer_batches")
    .select("id, created_by, status, created_at, approved_at, finished_at")
    .eq("created_by", creatorId);
  if (batchId) query = query.eq("id", batchId);
  else query = query.in("status", ["waiting", "copying"]).order("created_at", {ascending: false}).limit(1);
  const {data: batch} = await query.maybeSingle();
  if (!batch) return null;
  const {data: items} = await svc
    .from("gallery_transfer_items")
    .select("id, video_id, image_id, filename, filesize, content_type, storage_key, source_display_aspect, title, description, status, error")
    .eq("batch_id", batch.id)
    .order("filename");
  return {batch, items: items ?? []};
}

export async function GET(request: NextRequest) {
  if (!galleryTransferAuthorized(request)) return unauthorized();
  const creatorId = request.nextUrl.searchParams.get("creatorId")?.trim() || "";
  if (!creatorId) {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "creatorId required"}}, {status: 400});
  }
  const open = await loadBatch(creatorId);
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
  if (!galleryTransferAuthorized(request)) return unauthorized();
  const body = (await request.json().catch(() => null)) as {
    creatorId?: unknown;
    action?: unknown;
    batchId?: unknown;
    itemId?: unknown;
    error?: unknown;
  } | null;
  const creatorId = typeof body?.creatorId === "string" ? body.creatorId.trim() : "";
  const action = typeof body?.action === "string" ? body.action : "";
  const batchId = typeof body?.batchId === "string" ? body.batchId.trim() : "";
  const itemId = typeof body?.itemId === "string" ? body.itemId.trim() : "";
  if (!creatorId || !action) {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "creatorId and action required"}}, {status: 400});
  }

  const svc = createServiceRoleClient();

  if (action === "quota") {
    const open = await loadBatch(creatorId, batchId || undefined);
    const remaining = (open?.items ?? [])
      .filter((item) => item.status === "waiting" || item.status === "failed")
      .reduce((sum, item) => sum + (item.filesize ?? 0), 0);
    const quotaError = await refuseIfOverQuota(creatorId, remaining);
    if (quotaError) return quotaError;
    return NextResponse.json({success: true, data: {ok: true}});
  }

  if (!batchId) {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "batchId required"}}, {status: 400});
  }
  const open = await loadBatch(creatorId, batchId);
  if (!open) {
    return NextResponse.json({success: false, error: {code: "not_found", message: "Transfer not found"}}, {status: 404});
  }

  if (action === "lock") {
    if (open.batch.status === "copying") {
      return NextResponse.json({success: true, data: {batch: {id: open.batch.id, status: "copying"}}});
    }
    if (open.batch.status !== "waiting") {
      return NextResponse.json({success: false, error: {code: "conflict", message: "This transfer is no longer waiting"}}, {status: 409});
    }
    const {data: locked} = await svc
      .from("gallery_transfer_batches")
      .update({status: "copying", approved_at: new Date().toISOString()})
      .eq("id", batchId)
      .eq("created_by", creatorId)
      .eq("status", "waiting")
      .select("id, status")
      .maybeSingle();
    if (!locked) {
      const again = await loadBatch(creatorId, batchId);
      if (again?.batch.status === "copying") {
        return NextResponse.json({success: true, data: {batch: {id: batchId, status: "copying"}}});
      }
      return NextResponse.json({success: false, error: {code: "conflict", message: "This transfer is no longer waiting"}}, {status: 409});
    }
    return NextResponse.json({success: true, data: {batch: locked}});
  }

  if (action === "decline") {
    if (open.batch.status !== "waiting") {
      return NextResponse.json({success: false, error: {code: "conflict", message: "Only a waiting transfer can be declined"}}, {status: 409});
    }
    await svc
      .from("gallery_transfer_batches")
      .update({status: "cancelled", finished_at: new Date().toISOString()})
      .eq("id", batchId)
      .eq("created_by", creatorId)
      .eq("status", "waiting");
    return NextResponse.json({success: true, data: {ok: true}});
  }

  const item = open.items.find((row) => row.id === itemId);
  if (!item) {
    return NextResponse.json({success: false, error: {code: "not_found", message: "Transfer item not found"}}, {status: 404});
  }

  if (action === "download") {
    if (open.batch.status !== "copying") {
      return NextResponse.json({success: false, error: {code: "conflict", message: "Approve the transfer before copying"}}, {status: 409});
    }
    if (item.status === "copied" || item.status === "skipped") {
      return NextResponse.json({success: true, data: {item: publicBatchItem(item), download_url: null}});
    }
    try {
      const downloadUrl = await generatePresignedVideoUrl(item.storage_key, PRESIGN_TTL_SECONDS);
      return NextResponse.json({
        success: true,
        data: {
          item: {
            ...publicBatchItem(item),
            source_display_aspect: item.source_display_aspect,
            title: item.title,
            description: item.description,
          },
          download_url: downloadUrl,
        },
      });
    } catch {
      return NextResponse.json({success: false, error: {code: "server_error", message: "Failed to prepare download"}}, {status: 500});
    }
  }

  if (action === "copied" || action === "skipped" || action === "failed") {
    const nextStatus = action === "failed" ? "failed" : action;
    await svc
      .from("gallery_transfer_items")
      .update({
        status: nextStatus,
        error: action === "failed" ? (typeof body?.error === "string" ? body.error : "Copy failed") : null,
        copied_at: action === "failed" ? null : new Date().toISOString(),
      })
      .eq("id", itemId)
      .eq("batch_id", batchId);

    const refreshed = await loadBatch(creatorId, batchId);
    const remaining = (refreshed?.items ?? []).some((row) => row.status === "waiting" || row.status === "failed");
    if (!remaining) {
      await svc
        .from("gallery_transfer_batches")
        .update({status: "done", finished_at: new Date().toISOString()})
        .eq("id", batchId)
        .eq("created_by", creatorId);
    }
    return NextResponse.json({success: true, data: {ok: true, done: !remaining}});
  }

  return NextResponse.json({success: false, error: {code: "validation_error", message: "Unknown action"}}, {status: 400});
}
