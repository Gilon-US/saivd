import {NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {syncSubscriptionForUser} from "@/lib/billing/apply";
import {getBillingStatus} from "@/lib/billing/account";

export async function POST() {
  const supabase = await createClient();
  const {data: {user}} = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({success: false, error: {code: "unauthorized", message: "Authentication required"}}, {status: 401});
  }
  const result = await syncSubscriptionForUser(user.id);
  const status = await getBillingStatus(user.id);
  return NextResponse.json({success: true, data: {result, status}});
}
