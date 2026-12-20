import {NextRequest, NextResponse} from "next/server";
import {requireStaff} from "@/utils/auth-roles";
import {createServiceRoleClient} from "@/utils/supabase/service";
import {writeAudit} from "@/utils/audit";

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
  if (plan !== "premium" && plan !== "standard") {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "plan must be premium or standard"}}, {status: 400});
  }

  let endsAt: string | null = null;
  if (plan === "premium") {
    const raw = typeof body?.endsAt === "string" ? body.endsAt : "";
    const ends = new Date(raw);
    if (!raw || !Number.isFinite(ends.getTime()) || ends.getTime() <= Date.now()) {
      return NextResponse.json(
        {success: false, error: {code: "validation_error", message: "Premium needs an end date in the future"}},
        {status: 400},
      );
    }
    endsAt = ends.toISOString();
  }

  const svc = createServiceRoleClient();
  const existing = await svc.from("profiles").select("id, role").eq("id", id).maybeSingle();
  if (existing.error || !existing.data) {
    return NextResponse.json({success: false, error: {code: "not_found", message: "User not found"}}, {status: 404});
  }
  const planRead = await svc.from("profiles").select("id, role, plan, plan_ends_at").eq("id", id).maybeSingle();
  if (planRead.error || !planRead.data) {
    return NextResponse.json(
      {success: false, error: {code: "server_error", message: "Premium cannot be saved yet"}},
      {status: 500},
    );
  }
  const before = planRead.data;

  const {data: after, error: updateError} = await svc
    .from("profiles")
    .update({plan, plan_ends_at: endsAt})
    .eq("id", id)
    .select("id, role, plan, plan_ends_at")
    .single();
  if (updateError || !after) {
    return NextResponse.json({success: false, error: {code: "server_error", message: "Failed to update plan"}}, {status: 500});
  }

  await writeAudit({
    actorId: gate.user.id,
    action: "set_user_plan",
    targetId: id,
    before: {plan: before.plan, plan_ends_at: before.plan_ends_at, role: before.role},
    after: {plan: after.plan, plan_ends_at: after.plan_ends_at, role: after.role},
    request,
  });

  return NextResponse.json({success: true, data: after});
}
