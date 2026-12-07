"use client";

import {ReactNode} from "react";
import Link from "next/link";
import {LogoutButton} from "@/components/auth/LogoutButton";
import {ProfileProvider, useProfile} from "@/contexts/ProfileContext";
import {useAuth} from "@/contexts/AuthContext";
import {isArtistAdminProfile} from "@/lib/app-role";
import packageJson from "../../../package.json";

/**
 * Artist segment shell. Copied from the creator dashboard layout (option 2:
 * own pages, shared components). Role routing is enforced in middleware.
 * Andrew owns this folder; restyle freely. Do not fork shared components
 * (video/image grids, upload, profile) unless a change is artist-only.
 */
interface ArtistsLayoutProps {
  children: ReactNode;
}

const navLink = "px-3 py-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700";

function ArtistsShell({children}: ArtistsLayoutProps) {
  const {user} = useAuth();
  const {profile} = useProfile();
  const isArtistAdmin = isArtistAdminProfile(profile, user?.email);

  return (
    <div className="min-h-screen bg-blue-100 dark:bg-gray-900" data-segment="artists">
      <div className="flex flex-col">
        <header className="bg-white dark:bg-gray-800 shadow">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Link href="/artists" className="text-xl font-bold">
                SAIVD Artists
              </Link>
              <nav className="hidden md:flex space-x-4">
                <Link href="/artists/videos" className={navLink}>
                  Videos
                </Link>
                <Link href="/artists/images" className={navLink}>
                  Images
                </Link>
                <Link href="/artists/profile" className={navLink}>
                  Profile
                </Link>
                {isArtistAdmin && (
                  <Link href="/artists/settings" className={navLink}>
                    Settings
                  </Link>
                )}
              </nav>
            </div>
            <div className="flex items-center gap-4">
              <div className="hidden md:flex flex-col items-end text-sm leading-tight">
                <span className="font-medium text-gray-900 dark:text-gray-100">
                  {profile?.display_name ?? user?.email ?? ""}
                </span>
                {profile?.display_name && (
                  <span className="text-gray-500 dark:text-gray-400 text-xs">{profile.email ?? user?.email}</span>
                )}
              </div>
              <LogoutButton variant="ghost" size="sm" showIcon={true} />
            </div>
          </div>
        </header>
        <main className="flex-1 p-6">{children}</main>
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
