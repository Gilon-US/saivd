"use client";

import {useEffect, useState} from "react";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {formatBytes} from "@/lib/billing/format";

type Plan = {
  id: string;
  name: string;
  storage_bytes: number;
  monthly_usd: number;
  stripe_price_id: string | null;
  checkout_enabled: boolean;
  contact_only: boolean;
  sort_order: number;
  active: boolean;
};

export default function StaffBillingPlansPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/admin/billing/plans")
      .then((res) => res.json())
      .then((body) => {
        if (!body.success) throw new Error(body.error?.message || "Could not load plans");
        setPlans(body.data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load plans"));
  }, []);

  function update(id: string, patch: Partial<Plan>) {
    setPlans((rows) => rows.map((row) => (row.id === id ? {...row, ...patch} : row)));
    setSaved(false);
  }

  async function save() {
    setError(null);
    const res = await fetch("/api/admin/billing/plans", {
      method: "PUT",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({plans}),
    });
    const body = await res.json();
    if (!res.ok || !body.success) {
      setError(body.error?.message || "Could not save plans");
      return;
    }
    setPlans(body.data);
    setSaved(true);
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Storage plans</h2>
      <p className="text-sm text-gray-600">Edit the customer pricing table. Stripe prices are immutable, so a price change needs a new Stripe Price ID.</p>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {saved ? <p className="text-sm text-green-700">Plans saved.</p> : null}
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-left">
              <th className="p-2">Plan</th>
              <th className="p-2">Name</th>
              <th className="p-2">Storage bytes</th>
              <th className="p-2">Shown as</th>
              <th className="p-2">USD / month</th>
              <th className="p-2">Stripe Price ID</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((plan) => (
              <tr key={plan.id} className="border-t">
                <td className="p-2 font-medium">{plan.id}</td>
                <td className="p-2">
                  <Input value={plan.name} onChange={(e) => update(plan.id, {name: e.target.value})} />
                </td>
                <td className="p-2">
                  <Input
                    type="number"
                    value={plan.storage_bytes}
                    onChange={(e) => update(plan.id, {storage_bytes: Number(e.target.value)})}
                  />
                </td>
                <td className="p-2">{formatBytes(plan.storage_bytes)}</td>
                <td className="p-2">
                  <Input
                    type="number"
                    step="0.01"
                    value={plan.monthly_usd}
                    onChange={(e) => update(plan.id, {monthly_usd: Number(e.target.value)})}
                  />
                </td>
                <td className="p-2">
                  <Input
                    value={plan.stripe_price_id ?? ""}
                    onChange={(e) => update(plan.id, {stripe_price_id: e.target.value})}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button onClick={save}>Save plans</Button>
    </div>
  );
}
