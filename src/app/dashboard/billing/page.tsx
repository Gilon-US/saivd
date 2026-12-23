import {BillingPanel} from "@/components/billing/BillingPanel";

export default function DashboardBillingPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-3xl font-bold">Billing</h1>
      <BillingPanel pricingHref="/pricing" />
    </div>
  );
}
