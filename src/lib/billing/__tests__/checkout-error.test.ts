import {publicCheckoutError} from "../checkout-error";

describe("publicCheckoutError", () => {
  it("rewrites the Stripe automatic-tax customer address error", () => {
    const raw =
      "[req_naLdBIQjkMJIEJ] Automatic tax calculation in Checkout requires a valid address on the Customer. Add a valid address to the Customer or set `customer_update[address]` to 'auto' to save the billing address entered in Checkout to the Customer.";
    expect(publicCheckoutError(raw)).toBe(
      "Checkout needs a billing address for tax. Try again and enter the billing address on the Stripe page.",
    );
  });

  it("leaves other checkout errors unchanged", () => {
    expect(publicCheckoutError("Stripe price is not configured")).toBe("Stripe price is not configured");
  });
});
