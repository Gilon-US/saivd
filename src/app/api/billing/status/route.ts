import {NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {getBillingStatus} from "@/lib/billing/account";
import {syncSubscriptionForUser} from "@/lib/billing/apply";
import {stripeConfigured} from "@/lib/billing/stripe";

export async function GET() {
  const supabase = await createClient();
  const {data: {user}} = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({success: false, error: {code: "unauthorized", message: "Authentication required"}}, {status: 401});
  }
  if (stripeConfigured()) {
    try {
      await syncSubscriptionForUser(user.id);
    } catch {
      // Keep DB state if Stripe cannot be reached.
    }
  }
  const status = await getBillingStatus(user.id);
  if (!status) {
    return NextResponse.json({success: false, error: {code: "not_found", message: "Profile not found"}}, {status: 404});
  }
  return NextResponse.json({success: true, data: status});
}
