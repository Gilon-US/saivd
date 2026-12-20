export type PlanFields = {
  plan?: string | null;
  plan_ends_at?: string | null;
};

/** Premium is active only while the plan is premium and the end date is still ahead. */
export function isPremiumActive(profile: PlanFields | null | undefined, now: Date = new Date()): boolean {
  if (!profile || profile.plan !== "premium" || !profile.plan_ends_at) return false;
  const ends = new Date(profile.plan_ends_at);
  return Number.isFinite(ends.getTime()) && ends.getTime() > now.getTime();
}
