import {createServiceRoleClient} from "@/utils/supabase/service";
import {getBillingPlan, listBillingPlans, planIdFromPriceId} from "@/lib/billing/plans";
import {isStoragePlanId, SAIVD_APP_ID, type StoragePlanId} from "@/lib/billing/constants";
import {getStripe} from "@/lib/billing/stripe";
import type Stripe from "stripe";

function periodEndIso(sub: Stripe.Subscription | null): string | null {
  const end = sub?.items?.data?.[0]?.current_period_end ?? (sub as {current_period_end?: number} | null)?.current_period_end;
  if (!end) return null;
  return new Date(end * 1000).toISOString();
}

function priceIdFromSub(sub: Stripe.Subscription | null): string | null {
  const price = sub?.items?.data?.[0]?.price;
  if (!price) return null;
  return typeof price === "string" ? price : price.id;
}

export async function applyPaidPlan(opts: {
  userId: string;
  planId: StoragePlanId;
  customerId?: string | null;
  subscriptionId?: string | null;
  status?: string | null;
  periodEnd?: string | null;
}) {
  const svc = createServiceRoleClient();
  const {data: current} = await svc
    .from("profiles")
    .select("storage_plan, storage_plan_source, role")
    .eq("id", opts.userId)
    .maybeSingle();
  if (!current) return;
  if (current.role === "network" || (current.storage_plan === "enterprise" && current.storage_plan_source === "staff")) {
    await svc.from("profiles").update({
      stripe_customer_id: opts.customerId ?? undefined,
      stripe_subscription_id: opts.subscriptionId ?? undefined,
      subscription_last_checked_at: new Date().toISOString(),
    }).eq("id", opts.userId);
    return;
  }

  const active = opts.status === "active" || opts.status === "trialing" || opts.status === "past_due";
  // past_due keeps the paid cap until Stripe cancels the subscription.
  if (!active) {
    await svc.from("profiles").update({
      storage_plan: "free",
      storage_plan_source: "stripe",
      pending_storage_plan: null,
      subscription_status: opts.status ?? "canceled",
      subscription_period_end: opts.periodEnd ?? null,
      stripe_customer_id: opts.customerId ?? undefined,
      stripe_subscription_id: opts.subscriptionId ?? undefined,
      subscription_last_checked_at: new Date().toISOString(),
    }).eq("id", opts.userId);
    return;
  }

  await svc.from("profiles").update({
    storage_plan: opts.planId,
    storage_plan_source: "stripe",
    pending_storage_plan: null,
    subscription_status: opts.status,
    subscription_period_end: opts.periodEnd ?? null,
    stripe_customer_id: opts.customerId ?? undefined,
    stripe_subscription_id: opts.subscriptionId ?? undefined,
    subscription_last_checked_at: new Date().toISOString(),
  }).eq("id", opts.userId);
}

export async function syncSubscriptionForUser(userId: string) {
  const svc = createServiceRoleClient();
  const {data: profile} = await svc
    .from("profiles")
    .select("stripe_customer_id, stripe_subscription_id, email")
    .eq("id", userId)
    .maybeSingle();
  if (!profile) return {updated: false, reason: "user_not_found"};

  const stripe = getStripe();
  let subscription: Stripe.Subscription | null = null;
  if (profile.stripe_subscription_id) {
    try {
      subscription = await stripe.subscriptions.retrieve(profile.stripe_subscription_id);
    } catch {
      subscription = null;
    }
  }
  if (!subscription && profile.stripe_customer_id) {
    const list = await stripe.subscriptions.list({customer: profile.stripe_customer_id, status: "all", limit: 5});
    subscription = list.data.find((row) => row.status === "active" || row.status === "trialing" || row.status === "past_due") ?? list.data[0] ?? null;
  }
  if (!subscription) return {updated: false, reason: "no_subscription"};

  const plans = await listBillingPlans();
  const planId = planIdFromPriceId(plans, priceIdFromSub(subscription));
  if (!planId) return {updated: false, reason: "foreign_price"};

  await applyPaidPlan({
    userId,
    planId,
    customerId: typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id,
    subscriptionId: subscription.id,
    status: subscription.status,
    periodEnd: periodEndIso(subscription),
  });
  return {updated: true, reason: "synced"};
}

export async function handleStripeEvent(event: Stripe.Event) {
  const svc = createServiceRoleClient();
  const inserted = await svc.from("billing_events").insert({
    stripe_event_id: event.id,
    event_type: event.type,
    payload_json: event as unknown as Record<string, unknown>,
  });
  if (inserted.error) {
    if (inserted.error.code === "23505") return {ok: true, outcome: "duplicate"};
  }

  const obj = event.data.object as unknown as Record<string, unknown>;
  const metadata = (obj.metadata && typeof obj.metadata === "object" ? obj.metadata : {}) as Record<string, string>;
  if (metadata.saivdApp && metadata.saivdApp !== SAIVD_APP_ID) {
    await svc.from("billing_events").update({outcome: "ignored_other_app", processed_at: new Date().toISOString()}).eq("stripe_event_id", event.id);
    return {ok: true, outcome: "ignored_other_app"};
  }

  const plans = await listBillingPlans();
  const saivdPriceIds = new Set(plans.map((plan) => plan.stripe_price_id).filter(Boolean));

  let userId = metadata.saivdUserId || (typeof obj.client_reference_id === "string" ? obj.client_reference_id : "");
  const customerId = typeof obj.customer === "string" ? obj.customer : "";
  if (!userId && customerId) {
    const {data} = await svc.from("profiles").select("id").eq("stripe_customer_id", customerId).maybeSingle();
    userId = data?.id ?? "";
  }

  const interesting = [
    "checkout.session.completed",
    "invoice.paid",
    "invoice.payment_succeeded",
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
  ];
  if (!interesting.includes(event.type)) {
    await svc.from("billing_events").update({outcome: "ignored_type", processed_at: new Date().toISOString()}).eq("stripe_event_id", event.id);
    return {ok: true, outcome: "ignored_type"};
  }

  if (event.type.startsWith("customer.subscription.")) {
    const sub = event.data.object as Stripe.Subscription;
    const priceId = priceIdFromSub(sub);
    if (priceId && saivdPriceIds.size && !saivdPriceIds.has(priceId)) {
      await svc.from("billing_events").update({outcome: "ignored_foreign_price", processed_at: new Date().toISOString()}).eq("stripe_event_id", event.id);
      return {ok: true, outcome: "ignored_foreign_price"};
    }
    if (!userId && typeof sub.customer === "string") {
      const {data} = await svc.from("profiles").select("id").eq("stripe_customer_id", sub.customer).maybeSingle();
      userId = data?.id ?? "";
    }
    const planId = planIdFromPriceId(plans, priceId) ?? "base";
    if (!userId) {
      await svc.from("billing_unmatched_events").insert({
        stripe_event_id: event.id,
        event_type: event.type,
        stripe_customer_id: typeof sub.customer === "string" ? sub.customer : null,
        stripe_subscription_id: sub.id,
        payload_json: event as unknown as Record<string, unknown>,
      });
      await svc.from("billing_events").update({outcome: "unmatched", processed_at: new Date().toISOString()}).eq("stripe_event_id", event.id);
      return {ok: true, outcome: "unmatched"};
    }
    const status = event.type === "customer.subscription.deleted" ? "canceled" : sub.status;
    await applyPaidPlan({
      userId,
      planId: isStoragePlanId(planId) ? planId : "base",
      customerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
      subscriptionId: sub.id,
      status,
      periodEnd: periodEndIso(sub),
    });
    await svc.from("billing_events").update({outcome: "applied", matched_user_id: userId, processed_at: new Date().toISOString()}).eq("stripe_event_id", event.id);
    return {ok: true, outcome: "applied", userId};
  }

  if (!userId) {
    await svc.from("billing_unmatched_events").insert({
      stripe_event_id: event.id,
      event_type: event.type,
      stripe_customer_id: customerId || null,
      payload_json: event as unknown as Record<string, unknown>,
    });
    await svc.from("billing_events").update({outcome: "unmatched", processed_at: new Date().toISOString()}).eq("stripe_event_id", event.id);
    return {ok: true, outcome: "unmatched"};
  }

  await syncSubscriptionForUser(userId);
  await svc.from("billing_events").update({outcome: "applied", matched_user_id: userId, processed_at: new Date().toISOString()}).eq("stripe_event_id", event.id);
  return {ok: true, outcome: "applied", userId};
}

export async function ensureStripeCustomer(userId: string, email: string | null, name: string | null) {
  const svc = createServiceRoleClient();
  const {data} = await svc.from("profiles").select("stripe_customer_id").eq("id", userId).maybeSingle();
  if (data?.stripe_customer_id) return data.stripe_customer_id as string;
  const stripe = getStripe();
  const customer = await stripe.customers.create({
    email: email || undefined,
    name: name || undefined,
    metadata: {saivdApp: SAIVD_APP_ID, saivdUserId: userId},
  });
  await svc.from("profiles").update({stripe_customer_id: customer.id}).eq("id", userId);
  return customer.id;
}

export async function priceIdForPlan(planId: StoragePlanId): Promise<string | null> {
  const plan = await getBillingPlan(planId);
  if (plan?.stripe_price_id) return plan.stripe_price_id;
  if (planId === "base") return process.env.STRIPE_PRICE_ID_BASE || null;
  if (planId === "standard") return process.env.STRIPE_PRICE_ID_STANDARD || null;
  return null;
}
