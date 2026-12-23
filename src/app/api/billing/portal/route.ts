import {NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {loadBillingAccount} from "@/lib/billing/account";
import {getStripe, stripeConfigured} from "@/lib/billing/stripe";
import {isArtistRole} from "@/lib/app-role";

export async function POST() {
  const supabase = await createClient();
  const {data: {user}} = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({success: false, error: {code: "unauthorized", message: "Authentication required"}}, {status: 401});
  }
  if (!stripeConfigured()) {
    return NextResponse.json({success: false, error: {code: "server_error", message: "Billing is not configured"}}, {status: 503});
  }
  const account = await loadBillingAccount(user.id);
  if (!account?.stripeCustomerId) {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "No Stripe customer found"}}, {status: 400});
  }
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
  const stripe = getStripe();
  const session = await stripe.billingPortal.sessions.create({
    customer: account.stripeCustomerId,
    return_url: `${appUrl}${isArtistRole(account.role) ? "/artists/billing" : "/dashboard/billing"}`,
  });
  return NextResponse.json({success: true, data: {url: session.url}});
}
