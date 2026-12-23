import {NextRequest, NextResponse} from "next/server";
import {getStripe} from "@/lib/billing/stripe";
import {handleStripeEvent} from "@/lib/billing/apply";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({success: false, error: {code: "server_error", message: "Webhook secret not configured"}}, {status: 503});
  }
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "Missing Stripe signature"}}, {status: 400});
  }
  const raw = await request.text();
  let event;
  try {
    event = getStripe().webhooks.constructEvent(raw, signature, secret);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid signature";
    return NextResponse.json({success: false, error: {code: "validation_error", message}}, {status: 400});
  }
  try {
    await handleStripeEvent(event);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Webhook handling failed";
    return NextResponse.json({success: false, error: {code: "server_error", message}}, {status: 500});
  }
  return NextResponse.json({received: true});
}
