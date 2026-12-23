"use client";

import Link from "next/link";
import {usePathname} from "next/navigation";
import styles from "./settings.module.css";

const tabs = [
  {suffix: "/general", label: "General"},
  {suffix: "/users", label: "Users"},
  {suffix: "/admins", label: "Admins"},
  {suffix: "/activity", label: "Activity"},
  {suffix: "/billing", label: "Billing"},
] as const;

const basePath = "/artists/settings";

export function ArtistsSettingsNav() {
  const pathname = usePathname();

  return (
    <nav className={styles.tabs} role="tablist" aria-label="Settings sections">
      {tabs.map((tab) => {
        const href = `${basePath}${tab.suffix}`;
        const on = pathname === href || pathname?.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            role="tab"
            aria-selected={on}
            className={[styles.tab, on ? styles.tabOn : ""].filter(Boolean).join(" ")}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
