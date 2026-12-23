"use client";

import {ReactNode} from "react";
import Link from "next/link";
import {LogoutButton} from "@/components/auth/LogoutButton";
import {ProfileProvider, useProfile} from "@/contexts/ProfileContext";
import {useAuth} from "@/contexts/AuthContext";
import {isStaffProfile} from "@/lib/app-role";
import {isPremiumActive} from "@/lib/plan";
import {OpenGalleryButton} from "@/components/gallery/OpenGalleryButton";
import packageJson from "../../../package.json";

interface DashboardLayoutProps {
  children: ReactNode;
}

function DashboardShell({children}: DashboardLayoutProps) {
  const {user} = useAuth();
  const {profile} = useProfile();
  const isStaff = isStaffProfile(profile, user?.email);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="flex flex-col">
        <header className="bg-white dark:bg-gray-800 shadow">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Link href="/dashboard" className="text-xl font-bold">
                SAIVD
              </Link>
              <nav className="hidden md:flex space-x-4">
                <Link href="/dashboard" className="px-3 py-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700">
                  Dashboard
                </Link>
                <Link
                  href="/dashboard/videos"
                  className="px-3 py-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700">
                  Videos
                </Link>
                <Link
                  href="/dashboard/images"
                  className="px-3 py-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700">
                  Images
                </Link>
                <Link
                  href="/dashboard/profile"
                  className="px-3 py-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700">
                  Profile
                </Link>
                <Link
                  href="/dashboard/billing"
                  className="px-3 py-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700">
                  Billing
                </Link>
                <Link
                  href="/pricing"
                  className="px-3 py-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700">
                  Pricing
                </Link>
                {isStaff && (
                  <Link
                    href="/dashboard/settings"
                    className="px-3 py-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700">
                    Settings
                  </Link>
                )}
              </nav>
            </div>
            <div className="flex items-center gap-4">
              {isPremiumActive(profile) ? <OpenGalleryButton /> : null}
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
            © {new Date().getFullYear()} SAIVD App. All rights reserved. v{packageJson.version}
          </div>
        </footer>
      </div>
    </div>
  );
}

export default function DashboardLayout({children}: DashboardLayoutProps) {
  return (
    <ProfileProvider>
      <DashboardShell>{children}</DashboardShell>
    </ProfileProvider>
  );
}
