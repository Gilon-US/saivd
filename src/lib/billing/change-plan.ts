import {createServiceRoleClient} from "@/utils/supabase/service";
import {loadBillingAccount} from "@/lib/billing/account";
import {applyPaidPlan, priceIdForPlan} from "@/lib/billing/apply";
import {PLAN_RANK, type StoragePlanId} from "@/lib/billing/constants";
import {getStripe} from "@/lib/billing/stripe";
import type Stripe from "stripe";

function billingPath(role: string | null): string {
  return role === "artist" || role === "artist_admin" ? "/artists/billing" : "/dashboard/billing";
}

function periodEndUnix(sub: Stripe.Subscription): number | null {
  return sub.items?.data?.[0]?.current_period_end ?? (sub as {current_period_end?: number}).current_period_end ?? null;
}

function periodStartUnix(sub: Stripe.Subscription): number | null {
  return sub.items?.data?.[0]?.current_period_start ?? (sub as {current_period_start?: number}).current_period_start ?? null;
}

function priceIdFromSub(sub: Stripe.Subscription): string | null {
  const price = sub.items?.data?.[0]?.price;
  if (!price) return null;
  return typeof price === "string" ? price : price.id;
}

async function retrieveActiveSubscription(subscriptionId: string | null): Promise<Stripe.Subscription | null> {
  if (!subscriptionId) return null;
  try {
    const sub = await getStripe().subscriptions.retrieve(subscriptionId);
    if (sub.status === "active" || sub.status === "trialing" || sub.status === "past_due") return sub;
    return null;
  } catch {
    return null;
  }
}

async function releaseSchedule(sub: Stripe.Subscription) {
  const scheduleId = typeof sub.schedule === "string" ? sub.schedule : sub.schedule?.id;
  if (!scheduleId) return;
  await getStripe().subscriptionSchedules.release(scheduleId);
}

async function setPendingPlan(userId: string, planId: StoragePlanId | null) {
  const svc = createServiceRoleClient();
  await svc.from("profiles").update({pending_storage_plan: planId}).eq("id", userId);
}

export async function changeStoragePlan(userId: string, planId: StoragePlanId): Promise<{url?: string; applied?: boolean; pending?: boolean; message?: string}> {
  const account = await loadBillingAccount(userId);
  if (!account) throw new Error("Profile not found");
  if (account.exempt || account.storagePlan === "enterprise") {
    throw new Error("This account does not use Stripe checkout");
  }
  if (planId === "enterprise") throw new Error("Enterprise is arranged with SAIVD");

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
  if (!appUrl) throw new Error("App URL is not configured");
  const returnPath = billingPath(account.role);
  const stripe = getStripe();
  const subscription = await retrieveActiveSubscription(account.stripeSubscriptionId);

  if (!subscription) {
    if (planId === "free") {
      return {url: `${appUrl}${returnPath}`, applied: true};
    }
    const priceId = await priceIdForPlan(planId);
    if (!priceId) throw new Error("Stripe price is not configured");
    const {ensureStripeCustomer} = await import("@/lib/billing/apply");
    const customerId = await ensureStripeCustomer(userId, account.email, null);
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [{price: priceId, quantity: 1}],
      success_url: `${appUrl}${returnPath}?billing=success`,
      cancel_url: `${appUrl}/pricing?billing=cancel`,
      client_reference_id: userId,
      metadata: {saivdApp: "creator", saivdUserId: userId, storagePlan: planId},
      subscription_data: {
        metadata: {saivdApp: "creator", saivdUserId: userId, storagePlan: planId},
      },
      automatic_tax: {enabled: true},
      billing_address_collection: "required",
      customer_update: {address: "auto"},
    });
    if (!session.url) throw new Error("Checkout could not start");
    return {url: session.url};
  }

  if (planId === account.storagePlan && !account.pendingStoragePlan) {
    return {url: `${appUrl}${returnPath}`, applied: true};
  }

  await releaseSchedule(subscription);
  const fresh = await stripe.subscriptions.retrieve(subscription.id);

  if (PLAN_RANK[planId] > PLAN_RANK[account.storagePlan]) {
    const priceId = await priceIdForPlan(planId);
    const itemId = fresh.items.data[0]?.id;
    if (!priceId || !itemId) throw new Error("Stripe price is not configured");
    const updated = await stripe.subscriptions.update(fresh.id, {
      items: [{id: itemId, price: priceId}],
      proration_behavior: "create_prorations",
      cancel_at_period_end: false,
      metadata: {saivdApp: "creator", saivdUserId: userId, storagePlan: planId},
    });
    await applyPaidPlan({
      userId,
      planId,
      customerId: typeof updated.customer === "string" ? updated.customer : updated.customer.id,
      subscriptionId: updated.id,
      status: updated.status,
      periodEnd: periodEndUnix(updated) ? new Date(periodEndUnix(updated)! * 1000).toISOString() : null,
    });
    return {url: `${appUrl}${returnPath}?billing=success`, applied: true};
  }

  if (planId === "free") {
    await stripe.subscriptions.update(fresh.id, {cancel_at_period_end: true});
    await setPendingPlan(userId, "free");
    return {url: `${appUrl}${returnPath}`, pending: true, message: "Your paid plan stays active until the end of the current period."};
  }

  const currentPrice = priceIdFromSub(fresh);
  const nextPrice = await priceIdForPlan(planId);
  const start = periodStartUnix(fresh);
  const end = periodEndUnix(fresh);
  if (!currentPrice || !nextPrice || !start || !end) throw new Error("Could not schedule the plan change");

  const schedule = await stripe.subscriptionSchedules.create({from_subscription: fresh.id});
  await stripe.subscriptionSchedules.update(schedule.id, {
    end_behavior: "release",
    phases: [
      {
        items: [{price: currentPrice, quantity: 1}],
        start_date: start,
        end_date: end,
      },
      {
        items: [{price: nextPrice, quantity: 1}],
        start_date: end,
      },
    ],
  });
  await setPendingPlan(userId, planId);
  return {url: `${appUrl}${returnPath}`, pending: true, message: "The lower plan starts at the end of the current paid period."};
}

export async function cancelStripeForUser(userId: string) {
  const account = await loadBillingAccount(userId);
  if (!account?.stripeSubscriptionId) return;
  try {
    await getStripe().subscriptions.cancel(account.stripeSubscriptionId);
  } catch {
    // Continue account deletion even if Stripe already canceled the subscription.
  }
}
