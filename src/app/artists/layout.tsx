"use client";

import {ReactNode, useEffect, useId, useRef, useState} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {ChevronDownIcon, MenuIcon, UploadIcon, XIcon} from "lucide-react";
import {LogoutButton} from "@/components/auth/LogoutButton";
import {ProfileProvider, useProfile} from "@/contexts/ProfileContext";
import {useAuth} from "@/contexts/AuthContext";
import {isStaffProfile} from "@/lib/app-role";
import packageJson from "../../../package.json";
import {Lockup} from "./_components/saivd-for-artists/Logo";
import {content} from "./_components/saivd-for-artists/content";
import styles from "./_components/saivd-for-artists/pilot.module.css";

/**
 * Artist segment shell. Copied from the creator dashboard layout (option 2:
 * own pages, shared components). Role routing is enforced in middleware.
 * Andrew owns this folder; restyle freely. Do not fork shared components
 * (video/image grids, upload, profile) unless a change is artist-only.
 */
interface ArtistsLayoutProps {
  children: ReactNode;
}

const FONTS =
  "https://fonts.googleapis.com/css2?family=Archivo:wght@700;800&family=IBM+Plex+Mono:wght@500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap";

/** Viewer Library (same tab). Address is external; label only changes here. */
const VIEWER_LIBRARY_URL = content.nav.libraryHref;
/** Viewer Preferences, on the same origin as the Library nav link. */
const VIEWER_PREFERENCES_URL = new URL("/artists/preferences", VIEWER_LIBRARY_URL).href;
/** Viewer Pricing, on the same origin as the Library nav link. */
const VIEWER_PRICING_URL = new URL("/artists/pricing", VIEWER_LIBRARY_URL).href;

function navLinkClass(pathname: string, href: string): string {
  const on = pathname === href || (href !== "/artists" && pathname.startsWith(`${href}/`));
  return [styles.navLink, on ? styles.navLinkOn : ""].filter(Boolean).join(" ");
}

/** Pages that use pilot `.container` (max-width 1200 + --gutter). Skip layout p-6 so header aligns. */
function usesPilotContainer(pathname: string): boolean {
  return (
    pathname === "/artists/dashboard" ||
    pathname.startsWith("/artists/dashboard/") ||
    pathname === "/artists/discover" ||
    pathname.startsWith("/artists/discover/") ||
    pathname === "/artists/upload" ||
    pathname.startsWith("/artists/upload/") ||
    pathname === "/artists/profile" ||
    pathname.startsWith("/artists/profile/") ||
    pathname.startsWith("/artists/work/") ||
    pathname.startsWith("/artists/settings")
  );
}

function ArtistsShell({children}: ArtistsLayoutProps) {
  const {user} = useAuth();
  const {profile} = useProfile();
  const pathname = usePathname();
  const c = content.nav;
  const mainPad = usesPilotContainer(pathname) ? "flex-1" : "flex-1 p-6";
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const menuId = useId();
  const accountMenuId = useId();
  const menuWrapRef = useRef<HTMLDivElement>(null);
  const accountWrapRef = useRef<HTMLDivElement>(null);
  const signedIn = Boolean(user);
  const isStaff = isStaffProfile(profile, user?.email);

  useEffect(() => {
    setMenuOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen && !accountOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setAccountOpen(false);
      }
    };
    const onPointer = (e: MouseEvent | TouchEvent) => {
      const target = e.target;
      if (!(target instanceof Node)) return;
      if (menuOpen && menuWrapRef.current && !menuWrapRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (accountOpen && accountWrapRef.current && !accountWrapRef.current.contains(target)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
    };
  }, [menuOpen, accountOpen]);

  const accountName = profile?.display_name ?? user?.email ?? "";
  const accountEmail = profile?.display_name ? (profile.email ?? user?.email) : null;
  const isStudioPage =
    pathname === "/artists/dashboard" || pathname.startsWith("/artists/dashboard/");

  const primaryNav = (
    <>
      <Link href="/artists/dashboard" className={navLinkClass(pathname, "/artists/dashboard")}>
        {c.dashboard}
      </Link>
      {signedIn ? (
        <a href={VIEWER_LIBRARY_URL} className={styles.navLink}>
          {c.library}
        </a>
      ) : null}
      <Link href="/artists/profile" className={navLinkClass(pathname, "/artists/profile")}>
        {c.profile}
      </Link>
      <Link href="/artists/discover" className={navLinkClass(pathname, "/artists/discover")}>
        {c.discover}
      </Link>
    </>
  );

  return (
    <div
      className={isStudioPage ? styles.studioPageOuter : "min-h-screen bg-blue-100 dark:bg-gray-900"}
      data-segment="artists"
      data-studio-page={isStudioPage ? "1" : undefined}
    >
      <link rel="stylesheet" href={FONTS} />
      <div className="flex flex-col min-h-screen">
        <header className={styles.nav}>
          <nav className={styles.navInner} aria-label="Artists">
            <Link href="/artists" className={styles.navHome} aria-label={c.homeLabel}>
              <Lockup height={42} label="Saivd" />
              <span className={styles.navTag}>Artists</span>
            </Link>

            <div className={styles.navLinksDesktop}>
              {primaryNav}
              <Link href="/artists/upload" className={styles.navUploadBtn}>
                <UploadIcon className="h-4 w-4" aria-hidden="true" />
                {c.startBinding}
              </Link>
              <div className={styles.navAccount} ref={accountWrapRef}>
                <div className={styles.navAccountText}>
                  <span className={styles.navAccountName}>{accountName}</span>
                  {accountEmail ? <span className={styles.navAccountEmail}>{accountEmail}</span> : null}
                </div>
                <button
                  type="button"
                  className={styles.navAccountMenuBtn}
                  aria-expanded={accountOpen}
                  aria-controls={accountMenuId}
                  aria-label={c.accountMenu}
                  onClick={() => setAccountOpen((open) => !open)}
                >
                  <ChevronDownIcon className="h-4 w-4" aria-hidden="true" />
                </button>
                {accountOpen ? (
                  <div id={accountMenuId} className={styles.navAccountMenu} role="menu">
                    {signedIn ? (
                      <a
                        href={VIEWER_PREFERENCES_URL}
                        className={styles.navAccountMenuItem}
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                      >
                        {c.preferences}
                      </a>
                    ) : null}
                    {signedIn ? (
                      <Link
                        href="/artists/billing"
                        className={styles.navAccountMenuItem}
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                      >
                        Billing
                      </Link>
                    ) : null}
                    <a
                      href={VIEWER_PRICING_URL}
                      className={styles.navAccountMenuItem}
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                    >
                      Pricing
                    </a>
                    {isStaff ? (
                      <Link
                        href="/artists/settings"
                        className={styles.navAccountMenuItem}
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                      >
                        {c.settings}
                      </Link>
                    ) : null}
                    <div className={styles.navAccountMenuLogout} role="none">
                      <LogoutButton
                        variant="ghost"
                        size="sm"
                        showIcon={true}
                        className={styles.navLogout}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            <div className={styles.navMobileActions} ref={menuWrapRef}>
              <button
                type="button"
                className={styles.navMenuBtn}
                aria-expanded={menuOpen}
                aria-controls={menuId}
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                onClick={() => setMenuOpen((open) => !open)}
              >
                {menuOpen ? <XIcon className="h-5 w-5" aria-hidden="true" /> : <MenuIcon className="h-5 w-5" aria-hidden="true" />}
              </button>
              {menuOpen ? (
                <div id={menuId} className={styles.navMobileMenu} role="menu">
                  <Link
                    href="/artists/dashboard"
                    className={navLinkClass(pathname, "/artists/dashboard")}
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                  >
                    {c.dashboard}
                  </Link>
                  {signedIn ? (
                    <a
                      href={VIEWER_LIBRARY_URL}
                      className={styles.navLink}
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                    >
                      {c.library}
                    </a>
                  ) : null}
                  <Link
                    href="/artists/profile"
                    className={navLinkClass(pathname, "/artists/profile")}
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                  >
                    {c.profile}
                  </Link>
                  <Link
                    href="/artists/discover"
                    className={navLinkClass(pathname, "/artists/discover")}
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                  >
                    {c.discover}
                  </Link>
                  <Link
                    href="/artists/upload"
                    className={styles.navUploadBtn}
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                  >
                    <UploadIcon className="h-4 w-4" aria-hidden="true" />
                    {c.startBinding}
                  </Link>
                  <div className={styles.navMobileMenuAccount}>
                    {accountName ? <span className={styles.navAccountName}>{accountName}</span> : null}
                    {accountEmail ? <span className={styles.navAccountEmail}>{accountEmail}</span> : null}
                    {signedIn ? (
                      <a
                        href={VIEWER_PREFERENCES_URL}
                        className={styles.navLink}
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                      >
                        {c.preferences}
                      </a>
                    ) : null}
                    {isStaff ? (
                      <Link
                        href="/artists/settings"
                        className={styles.navLink}
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                      >
                        {c.settings}
                      </Link>
                    ) : null}
                    <LogoutButton
                      variant="ghost"
                      size="sm"
                      showIcon={true}
                      className={styles.navLogout}
                    />
                  </div>
                </div>
              ) : null}
            </div>
          </nav>
        </header>
        <main className={mainPad}>{children}</main>
        <footer
          className={
            isStudioPage
              ? styles.studioPageLayoutFooter
              : "bg-white dark:bg-gray-800 shadow-inner py-4"
          }
        >
          <div
            className={
              isStudioPage
                ? styles.studioPageLayoutFooterInner
                : "container mx-auto px-4 text-center text-sm text-gray-500"
            }
          >
            © {new Date().getFullYear()} SAIVD Artists. All rights reserved. v{packageJson.version}
          </div>
        </footer>
      </div>
    </div>
  );
}

export default function ArtistsLayout({children}: ArtistsLayoutProps) {
  return (
    <ProfileProvider>
      <ArtistsShell>{children}</ArtistsShell>
    </ProfileProvider>
  );
}
