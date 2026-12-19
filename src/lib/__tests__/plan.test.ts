import {isPremiumActive} from "../plan";

const now = new Date("2026-12-19T12:00:00.000Z");

describe("isPremiumActive", () => {
  it("accepts premium that ends in the future", () => {
    expect(isPremiumActive({plan: "premium", plan_ends_at: "2026-12-20T12:00:00.000Z"}, now)).toBe(true);
  });

  it("refuses standard, ended and missing end dates", () => {
    expect(isPremiumActive({plan: "standard", plan_ends_at: "2026-12-20T12:00:00.000Z"}, now)).toBe(false);
    expect(isPremiumActive({plan: "premium", plan_ends_at: "2026-12-18T12:00:00.000Z"}, now)).toBe(false);
    expect(isPremiumActive({plan: "premium", plan_ends_at: null}, now)).toBe(false);
    expect(isPremiumActive(null, now)).toBe(false);
  });
});
