import {createServiceRoleClient} from "@/utils/supabase/service";
import {DEFAULT_PLAN_BYTES, isStoragePlanId, type StoragePlanId} from "@/lib/billing/constants";

export type BillingPlan = {
  id: StoragePlanId;
  name: string;
  storage_bytes: number;
  monthly_usd: number;
  stripe_price_id: string | null;
  checkout_enabled: boolean;
  contact_only: boolean;
  sort_order: number;
  active: boolean;
};

const FALLBACK_PLANS: BillingPlan[] = [
  {id: "free", name: "Free", storage_bytes: DEFAULT_PLAN_BYTES.free, monthly_usd: 0, stripe_price_id: null, checkout_enabled: false, contact_only: false, sort_order: 1, active: true},
  {id: "base", name: "Base", storage_bytes: DEFAULT_PLAN_BYTES.base, monthly_usd: 9.99, stripe_price_id: null, checkout_enabled: true, contact_only: false, sort_order: 2, active: true},
  {id: "standard", name: "Standard", storage_bytes: DEFAULT_PLAN_BYTES.standard, monthly_usd: 199, stripe_price_id: null, checkout_enabled: true, contact_only: false, sort_order: 3, active: true},
  {id: "enterprise", name: "Enterprise", storage_bytes: DEFAULT_PLAN_BYTES.enterprise, monthly_usd: 0, stripe_price_id: null, checkout_enabled: false, contact_only: true, sort_order: 4, active: true},
];

function asPlan(row: Record<string, unknown>): BillingPlan | null {
  if (!isStoragePlanId(row.id)) return null;
  return {
    id: row.id,
    name: String(row.name ?? row.id),
    storage_bytes: Number(row.storage_bytes) || DEFAULT_PLAN_BYTES[row.id],
    monthly_usd: Number(row.monthly_usd) || 0,
    stripe_price_id: typeof row.stripe_price_id === "string" && row.stripe_price_id ? row.stripe_price_id : null,
    checkout_enabled: Boolean(row.checkout_enabled),
    contact_only: Boolean(row.contact_only),
    sort_order: Number(row.sort_order) || 0,
    active: row.active !== false,
  };
}

export async function listBillingPlans(): Promise<BillingPlan[]> {
  try {
    const svc = createServiceRoleClient();
    const {data, error} = await svc.from("billing_plans").select("*").eq("active", true).order("sort_order");
    if (error || !data?.length) return FALLBACK_PLANS;
    const plans = data.map((row) => asPlan(row as Record<string, unknown>)).filter((row): row is BillingPlan => Boolean(row));
    return plans.length ? plans : FALLBACK_PLANS;
  } catch {
    return FALLBACK_PLANS;
  }
}

export async function getBillingPlan(id: string): Promise<BillingPlan | null> {
  const plans = await listBillingPlans();
  return plans.find((plan) => plan.id === id) ?? null;
}

export function planIdFromPriceId(plans: BillingPlan[], priceId: string | null | undefined): StoragePlanId | null {
  if (!priceId) return null;
  const fromTable = plans.find((plan) => plan.stripe_price_id === priceId)?.id ?? null;
  if (fromTable) return fromTable;
  if (priceId === process.env.STRIPE_PRICE_ID_BASE) return "base";
  if (priceId === process.env.STRIPE_PRICE_ID_STANDARD) return "standard";
  return null;
}
