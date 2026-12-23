import {NextRequest, NextResponse} from "next/server";
import {requireStaff} from "@/utils/auth-roles";
import {createServiceRoleClient} from "@/utils/supabase/service";
import {listBillingPlans} from "@/lib/billing/plans";
import {isStoragePlanId} from "@/lib/billing/constants";
import {writeAudit} from "@/utils/audit";

export async function GET() {
  const gate = await requireStaff();
  if (gate.error || !gate.user) {
    return NextResponse.json(
      {success: false, error: {code: gate.error?.status === 401 ? "unauthorized" : "forbidden", message: gate.error?.message ?? "Forbidden"}},
      {status: gate.error?.status ?? 403},
    );
  }
  const plans = await listBillingPlans();
  return NextResponse.json({success: true, data: plans});
}

export async function PUT(request: NextRequest) {
  const gate = await requireStaff();
  if (gate.error || !gate.user) {
    return NextResponse.json(
      {success: false, error: {code: gate.error?.status === 401 ? "unauthorized" : "forbidden", message: gate.error?.message ?? "Forbidden"}},
      {status: gate.error?.status ?? 403},
    );
  }
  const body = await request.json().catch(() => null);
  const plans = Array.isArray(body?.plans) ? body.plans : null;
  if (!plans) {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "plans array required"}}, {status: 400});
  }
  const svc = createServiceRoleClient();
  const before = await listBillingPlans();
  for (const row of plans) {
    if (!isStoragePlanId(row?.id)) continue;
    const storageBytes = Number(row.storage_bytes);
    const monthly = Number(row.monthly_usd);
    if (!Number.isFinite(storageBytes) || storageBytes <= 0 || !Number.isFinite(monthly) || monthly < 0) {
      return NextResponse.json({success: false, error: {code: "validation_error", message: "Invalid plan values"}}, {status: 400});
    }
    const {error} = await svc.from("billing_plans").upsert({
      id: row.id,
      name: String(row.name || row.id),
      storage_bytes: Math.round(storageBytes),
      monthly_usd: monthly,
      stripe_price_id: typeof row.stripe_price_id === "string" && row.stripe_price_id.trim() ? row.stripe_price_id.trim() : null,
      checkout_enabled: Boolean(row.checkout_enabled),
      contact_only: Boolean(row.contact_only),
      sort_order: Number(row.sort_order) || 0,
      active: row.active !== false,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      return NextResponse.json({success: false, error: {code: "database_error", message: "Could not save plans"}}, {status: 500});
    }
  }
  const after = await listBillingPlans();
  await writeAudit({actorId: gate.user.id, action: "update_billing_plans", before, after, request});
  return NextResponse.json({success: true, data: after});
}
