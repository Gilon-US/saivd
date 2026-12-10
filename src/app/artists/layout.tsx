"use client";

import {ReactNode} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {UploadIcon} from "lucide-react";
import {LogoutButton} from "@/components/auth/LogoutButton";
import {ProfileProvider, useProfile} from "@/contexts/ProfileContext";
import {useAuth} from "@/contexts/AuthContext";
import {isArtistAdminProfile} from "@/lib/app-role";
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
    pathname === "/artists/register" ||
    pathname.startsWith("/artists/register/") ||
    pathname.startsWith("/artists/by/") ||
    pathname.startsWith("/artists/work/") ||
    pathname.startsWith("/artists/license/")
  );
}

function ArtistsShell({children}: ArtistsLayoutProps) {
  const {user} = useAuth();
  const {profile} = useProfile();
  const pathname = usePathname();
  const isArtistAdmin = isArtistAdminProfile(profile, user?.email);
  const c = content.nav;
  const mainPad = usesPilotContainer(pathname) ? "flex-1" : "flex-1 p-6";

  return (
    <div className="min-h-screen bg-blue-100 dark:bg-gray-900" data-segment="artists">
      <link rel="stylesheet" href={FONTS} />
      <div className="flex flex-col min-h-screen">
        <header className={styles.nav}>
          <nav className={styles.navInner} aria-label="Artists">
            <Link href="/artists" className={styles.navHome} aria-label={c.homeLabel}>
              <Lockup height={28} label="Saivd" />
              <span className={styles.navTag}>Artists</span>
            </Link>
            <div className={styles.navLinks}>
              <Link href="/artists/dashboard" className={navLinkClass(pathname, "/artists/dashboard")}>
                {c.dashboard}
              </Link>
              <Link href="/artists/upload" className={styles.navUploadBtn}>
                <UploadIcon className="h-4 w-4" aria-hidden="true" />
                Upload
              </Link>
              <Link href="/artists/profile" className={navLinkClass(pathname, "/artists/profile")}>
                Profile
              </Link>
              {isArtistAdmin && (
                <Link href="/artists/settings" className={navLinkClass(pathname, "/artists/settings")}>
                  Settings
                </Link>
              )}
              {isArtistAdmin && (
                <Link href="/artists/discover" className={navLinkClass(pathname, "/artists/discover")}>
                  {c.discover}
                </Link>
              )}
              <div className={styles.navAccount}>
                <div className={styles.navAccountText}>
                  <span className={styles.navAccountName}>{profile?.display_name ?? user?.email ?? ""}</span>
                  {profile?.display_name && (
                    <span className={styles.navAccountEmail}>{profile.email ?? user?.email}</span>
                  )}
                </div>
                <LogoutButton
                  variant="ghost"
                  size="sm"
                  showIcon={true}
                  className={styles.navLogout}
                />
              </div>
            </div>
          </nav>
        </header>
        <main className={mainPad}>{children}</main>
        <footer className="bg-white dark:bg-gray-800 shadow-inner py-4">
          <div className="container mx-auto px-4 text-center text-sm text-gray-500">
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
