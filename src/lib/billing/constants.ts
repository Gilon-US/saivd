export const STORAGE_PLAN_IDS = ["free", "base", "standard", "enterprise"] as const;
export type StoragePlanId = (typeof STORAGE_PLAN_IDS)[number];

export const DEFAULT_PLAN_BYTES: Record<StoragePlanId, number> = {
  free: 500 * 1024 * 1024,
  base: 5 * 1024 * 1024 * 1024,
  standard: 100 * 1024 * 1024 * 1024,
  enterprise: 1024 * 1024 * 1024 * 1024,
};

export const USAGE_ALERT_RATIO = 0.85;
export const SAIVD_APP_ID = "creator";
export const ENTERPRISE_CONTACT = "mailto:info@saivd.io";

export const PLAN_RANK: Record<StoragePlanId, number> = {
  free: 0,
  base: 1,
  standard: 2,
  enterprise: 3,
};

export function isStoragePlanId(value: unknown): value is StoragePlanId {
  return typeof value === "string" && (STORAGE_PLAN_IDS as readonly string[]).includes(value);
}
