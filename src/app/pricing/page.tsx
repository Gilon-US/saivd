import {PricingCards} from "@/components/billing/PricingCards";

export default function PricingPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold">Pricing</h1>
      <p className="mt-2 text-gray-600">Storage plans for SAIVD creator accounts. Prices are USD, monthly, before tax.</p>
      <div className="mt-8">
        <PricingCards checkoutBase="/login" />
      </div>
    </div>
  );
}
