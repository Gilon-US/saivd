"use client";

import {useEffect, useState} from "react";
import Link from "next/link";
import {Button} from "@/components/ui/button";
import {formatBytes, formatUsd} from "@/lib/billing/format";
import {ENTERPRISE_CONTACT} from "@/lib/billing/constants";

type Plan = {
  id: string;
  name: string;
  storage_bytes: number;
  monthly_usd: number;
  checkout_enabled: boolean;
  contact_only: boolean;
};

export function PricingCards({checkoutBase}: {checkoutBase: string}) {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    fetch("/api/billing/plans")
      .then((res) => res.json())
      .then((body) => {
        if (!body.success) throw new Error(body.error?.message || "Could not load pricing");
        setPlans(body.data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load pricing"));
    fetch("/api/billing/status")
      .then((res) => {
        if (res.ok) setSignedIn(true);
      })
      .catch(() => undefined);
  }, []);

  async function startCheckout(planId: string) {
    setBusy(planId);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({planId}),
      });
      const body = await res.json();
      if (res.status === 401) {
        window.location.href = checkoutBase;
        return;
      }
      if (!res.ok || !body.success || !body.data?.url) {
        throw new Error(body.error?.message || "Checkout could not start");
      }
      window.location.href = body.data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout could not start");
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((plan) => (
          <div key={plan.id} className="rounded-lg border bg-white p-5 shadow-sm dark:bg-gray-800">
            <h2 className="text-xl font-semibold">{plan.name}</h2>
            <p className="mt-2 text-2xl font-bold">
              {plan.contact_only ? "Let's talk" : plan.monthly_usd === 0 ? "Free" : `${formatUsd(plan.monthly_usd)}/mo`}
            </p>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Up to {formatBytes(plan.storage_bytes)}</p>
            <p className="mt-1 text-xs text-gray-500">USD, monthly, before tax</p>
            <div className="mt-4">
              {plan.contact_only ? (
                <Button asChild>
                  <a href={ENTERPRISE_CONTACT}>Contact us</a>
                </Button>
              ) : plan.checkout_enabled ? (
                <Button disabled={busy === plan.id} onClick={() => startCheckout(plan.id)}>
                  {busy === plan.id ? "Redirecting…" : `Choose ${plan.name}`}
                </Button>
              ) : signedIn ? (
                <Button variant="outline" disabled={busy === plan.id} onClick={() => startCheckout("free")}>
                  {busy === plan.id ? "Updating…" : "Switch to Free"}
                </Button>
              ) : (
                <Button asChild variant="outline">
                  <Link href={checkoutBase}>Start free</Link>
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
