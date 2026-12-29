import {NextRequest, NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {changeStoragePlan} from "@/lib/billing/change-plan";
import {stripeConfigured} from "@/lib/billing/stripe";
import {isStoragePlanId} from "@/lib/billing/constants";
import {publicCheckoutError} from "@/lib/billing/checkout-error";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {data: {user}} = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({success: false, error: {code: "unauthorized", message: "Authentication required"}}, {status: 401});
  }
  if (!stripeConfigured()) {
    return NextResponse.json({success: false, error: {code: "server_error", message: "Billing is not configured"}}, {status: 503});
  }

  const body = await request.json().catch(() => null);
  const planId = body?.planId;
  if (!isStoragePlanId(planId) || planId === "enterprise") {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "Choose Free, Base, or Standard"}}, {status: 400});
  }

  try {
    const result = await changeStoragePlan(user.id, planId);
    return NextResponse.json({success: true, data: result});
  } catch (err) {
    const raw = err instanceof Error ? err.message : "Checkout could not start";
    console.error("[billing checkout]", raw);
    const message = publicCheckoutError(raw);
    const status = raw.includes("does not use") ? 403 : raw.includes("not found") ? 404 : 503;
    return NextResponse.json({success: false, error: {code: status === 403 ? "forbidden" : "server_error", message}}, {status});
  }
}
