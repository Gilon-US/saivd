"use client";

import Link from "next/link";
import {usePathname} from "next/navigation";
import {cn} from "@/lib/utils";

const tabs = [
  {suffix: "/general", label: "General"},
  {suffix: "/users", label: "Users"},
  {suffix: "/admins", label: "Admins"},
  {suffix: "/activity", label: "Activity"},
  {suffix: "/billing", label: "Billing"},
];

export function SettingsNav({basePath = "/dashboard/settings"}: {basePath?: string}) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-gray-700 pb-3 mb-6">
      {tabs.map((tab) => {
        const href = `${basePath}${tab.suffix}`;
        const active = pathname === href || pathname?.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "px-3 py-2 rounded-md text-sm font-medium",
              active
                ? "bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900"
                : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
            )}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
