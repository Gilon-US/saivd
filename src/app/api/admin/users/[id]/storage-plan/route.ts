import {NextRequest, NextResponse} from "next/server";
import {requireStaff} from "@/utils/auth-roles";
import {createServiceRoleClient} from "@/utils/supabase/service";
import {writeAudit} from "@/utils/audit";
import {isStoragePlanId} from "@/lib/billing/constants";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PUT(request: NextRequest, context: {params: Promise<{id: string}>}) {
  const gate = await requireStaff();
  if (gate.error || !gate.user) {
    return NextResponse.json(
      {success: false, error: {code: gate.error?.status === 401 ? "unauthorized" : "forbidden", message: gate.error?.message ?? "Forbidden"}},
      {status: gate.error?.status ?? 403},
    );
  }
  const {id} = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "Invalid user ID"}}, {status: 400});
  }
  const body = await request.json().catch(() => null);
  const plan = body?.plan;
  if (!isStoragePlanId(plan)) {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "Invalid storage plan"}}, {status: 400});
  }
  const cap = body?.capBytes == null || body.capBytes === "" ? null : Number(body.capBytes);
  if (cap != null && (!Number.isFinite(cap) || cap <= 0)) {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "Invalid storage cap"}}, {status: 400});
  }

  const svc = createServiceRoleClient();
  const before = await svc.from("profiles").select("id, storage_plan, storage_plan_source, storage_cap_bytes").eq("id", id).maybeSingle();
  if (!before.data) {
    return NextResponse.json({success: false, error: {code: "not_found", message: "User not found"}}, {status: 404});
  }
  const {data: after, error} = await svc
    .from("profiles")
    .update({
      storage_plan: plan,
      storage_plan_source: "staff",
      storage_cap_bytes: cap,
      pending_storage_plan: null,
    })
    .eq("id", id)
    .select("id, storage_plan, storage_plan_source, storage_cap_bytes")
    .single();
  if (error || !after) {
    return NextResponse.json({success: false, error: {code: "server_error", message: "Failed to update storage plan"}}, {status: 500});
  }
  await writeAudit({actorId: gate.user.id, action: "set_storage_plan", targetId: id, before: before.data, after, request});
  return NextResponse.json({success: true, data: after});
}
