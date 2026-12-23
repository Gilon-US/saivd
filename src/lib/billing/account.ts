import {isBootstrapSuperuserEmail} from "@/lib/bootstrap-superuser";
import {isStaffRole} from "@/lib/app-role";
import {createServiceRoleClient} from "@/utils/supabase/service";
import {getBillingPlan, listBillingPlans} from "@/lib/billing/plans";
import {DEFAULT_PLAN_BYTES, isStoragePlanId, USAGE_ALERT_RATIO, type StoragePlanId} from "@/lib/billing/constants";
import {measureCreatorTotalBytes} from "@/lib/billing/usage";

export type BillingAccount = {
  userId: string;
  email: string | null;
  role: string | null;
  exempt: boolean;
  storagePlan: StoragePlanId;
  storagePlanSource: string;
  pendingStoragePlan: StoragePlanId | null;
  capBytes: number;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: string | null;
  subscriptionPeriodEnd: string | null;
  schemaReady: boolean;
};

function missingBillingSchema(error: {message?: string} | null): boolean {
  const message = (error?.message ?? "").toLowerCase();
  return message.includes("storage_plan") || message.includes("schema cache") || message.includes("does not exist");
}

export async function loadBillingAccount(userId: string): Promise<BillingAccount | null> {
  const svc = createServiceRoleClient();
  const {data, error} = await svc
    .from("profiles")
    .select("id, email, role, storage_plan, storage_plan_source, storage_cap_bytes, pending_storage_plan, stripe_customer_id, stripe_subscription_id, subscription_status, subscription_period_end")
    .eq("id", userId)
    .maybeSingle();

  if (error && missingBillingSchema(error)) {
    const basic = await svc.from("profiles").select("id, email, role").eq("id", userId).maybeSingle();
    if (!basic.data) return null;
    const role = typeof basic.data.role === "string" ? basic.data.role : "user";
    const storagePlan: StoragePlanId = role === "network" ? "enterprise" : "free";
    return {
      userId,
      email: basic.data.email ?? null,
      role,
      exempt: isStaffRole(role) || isBootstrapSuperuserEmail(basic.data.email),
      storagePlan,
      storagePlanSource: "default",
      pendingStoragePlan: null,
      capBytes: DEFAULT_PLAN_BYTES[storagePlan],
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      subscriptionStatus: null,
      subscriptionPeriodEnd: null,
      schemaReady: false,
    };
  }
  if (error || !data) return null;

  const role = typeof data.role === "string" ? data.role : "user";
  const exempt = isStaffRole(role) || isBootstrapSuperuserEmail(data.email);
  let storagePlan: StoragePlanId = isStoragePlanId(data.storage_plan) ? data.storage_plan : "free";
  if (role === "network") storagePlan = "enterprise";

  const plan = await getBillingPlan(storagePlan);
  const capBytes =
    typeof data.storage_cap_bytes === "number" && data.storage_cap_bytes > 0
      ? data.storage_cap_bytes
      : plan?.storage_bytes ?? DEFAULT_PLAN_BYTES[storagePlan];

  return {
    userId,
    email: data.email ?? null,
    role,
    exempt,
    storagePlan,
    storagePlanSource: data.storage_plan_source || "default",
    pendingStoragePlan: isStoragePlanId(data.pending_storage_plan) ? data.pending_storage_plan : null,
    capBytes,
    stripeCustomerId: data.stripe_customer_id ?? null,
    stripeSubscriptionId: data.stripe_subscription_id ?? null,
    subscriptionStatus: data.subscription_status ?? null,
    subscriptionPeriodEnd: data.subscription_period_end ?? null,
    schemaReady: true,
  };
}

export async function getBillingStatus(userId: string) {
  const account = await loadBillingAccount(userId);
  if (!account) return null;
  const plans = await listBillingPlans();
  let localBytes = 0;
  let viewerBytes = 0;
  let totalBytes = 0;
  let usageError: string | null = null;
  try {
    const measured = await measureCreatorTotalBytes(userId);
    localBytes = measured.localBytes;
    viewerBytes = measured.viewerBytes;
    totalBytes = measured.totalBytes;
  } catch (err) {
    usageError = err instanceof Error ? err.message : "usage_unavailable";
  }
  const ratio = account.capBytes > 0 ? totalBytes / account.capBytes : 0;
  return {
    ...account,
    plans,
    localBytes,
    viewerBytes,
    usedBytes: totalBytes,
    usageError,
    alert: !account.exempt && !usageError && ratio >= USAGE_ALERT_RATIO,
    overQuota: !account.exempt && !usageError && totalBytes >= account.capBytes,
  };
}
