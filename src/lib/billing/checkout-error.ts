/** Keep Stripe request ids in logs; show a short tax-address message on the pricing page. */
export function publicCheckoutError(message: string): string {
  if (/automatic tax calculation/i.test(message) && /valid address on the Customer/i.test(message)) {
    return "Checkout needs a billing address for tax. Try again and enter the billing address on the Stripe page.";
  }
  return message;
}
