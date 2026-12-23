"use client";

import {useEffect, useState} from "react";
import Link from "next/link";
import {Button} from "@/components/ui/button";
import {formatBytes, formatUsd} from "@/lib/billing/format";

type Status = {
  exempt: boolean;
  storagePlan: string;
  capBytes: number;
  usedBytes: number;
  localBytes: number;
  viewerBytes: number;
  alert: boolean;
  overQuota: boolean;
  usageError: string | null;
  stripeCustomerId: string | null;
  subscriptionPeriodEnd: string | null;
  pendingStoragePlan: string | null;
  schemaReady?: boolean;
  plans: Array<{id: string; name: string; monthly_usd: number; storage_bytes: number}>;
};

export function BillingPanel({pricingHref}: {pricingHref: string}) {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("billing") === "success") {
      await fetch("/api/billing/refresh", {method: "POST"});
    }
    const res = await fetch("/api/billing/status");
    const body = await res.json();
    if (!res.ok || !body.success) throw new Error(body.error?.message || "Could not load billing");
    setStatus(body.data);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load billing"));
  }, []);

  async function openPortal() {
    setBusy(true);
    try {
      const res = await fetch("/api/billing/portal", {method: "POST"});
      const body = await res.json();
      if (!res.ok || !body.success || !body.data?.url) throw new Error(body.error?.message || "Portal could not open");
      window.location.href = body.data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Portal could not open");
      setBusy(false);
    }
  }

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!status) return <p className="text-sm text-gray-500">Loading billing…</p>;

  const plan = status.plans.find((row) => row.id === status.storagePlan);

  return (
    <div className="space-y-4">
      {status.alert ? (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          You are using {formatBytes(status.usedBytes)} of {formatBytes(status.capBytes)}. Storage is at least 85% full.
        </div>
      ) : null}
      {status.overQuota ? (
        <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          Storage is full. Existing files stay available. New uploads and new viewer copies are blocked until usage is back under the plan cap.
        </div>
      ) : null}
      {status.usageError ? (
        <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          Storage usage could not be read. New uploads are paused until usage can be measured.
        </div>
      ) : null}
      <div className="rounded-lg border bg-white p-5 dark:bg-gray-800">
        <p className="text-sm text-gray-500">Current plan</p>
        <p className="text-2xl font-semibold capitalize">{plan?.name || status.storagePlan}</p>
        {status.exempt ? <p className="mt-1 text-sm text-gray-500">Staff accounts are exempt from storage charges.</p> : null}
        <p className="mt-3 text-sm">
          Used {formatBytes(status.usedBytes)} of {formatBytes(status.capBytes)}
        </p>
        <p className="text-xs text-gray-500">
          This app {formatBytes(status.localBytes)}
          {status.viewerBytes ? ` · connected viewer ${formatBytes(status.viewerBytes)}` : ""}
        </p>
        {plan && plan.monthly_usd > 0 ? <p className="mt-2 text-sm">{formatUsd(plan.monthly_usd)} / month before tax</p> : null}
        {status.subscriptionPeriodEnd ? (
          <p className="text-xs text-gray-500">Paid period ends {new Date(status.subscriptionPeriodEnd).toLocaleDateString()}</p>
        ) : null}
        {status.pendingStoragePlan ? (
          <p className="text-xs text-gray-500">Plan changes to {status.pendingStoragePlan} at the end of the current paid period.</p>
        ) : null}
        {status.schemaReady === false ? (
          <p className="text-xs text-amber-700">Storage billing is not active on this database yet.</p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild>
            <Link href={pricingHref}>Change plan</Link>
          </Button>
          {status.stripeCustomerId ? (
            <Button variant="outline" disabled={busy} onClick={openPortal}>
              Manage billing
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
