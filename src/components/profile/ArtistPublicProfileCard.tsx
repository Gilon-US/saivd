"use client";

import {useState} from "react";
import Image from "next/image";
import {LoadingSpinner} from "@/components/ui/loading-spinner";
import {Twitter, Instagram, Facebook, Youtube, Link as LinkIcon, Globe} from "lucide-react";

type PublicProfile = {
  id: string;
  display_name: string | null;
  bio: string | null;
  photo: string | null;
  created_at?: string;
  twitter_url?: string | null;
  instagram_url?: string | null;
  facebook_url?: string | null;
  youtube_url?: string | null;
  tiktok_url?: string | null;
  website_url?: string | null;
};

/** Public card for an artist owner. Creator public pages keep PublicProfileCard. */
export function ArtistPublicProfileCard({profile}: {profile: PublicProfile}) {
  const membershipSince = profile.created_at
    ? new Date(profile.created_at).toLocaleString("default", {month: "long", year: "numeric"})
    : null;

  return (
    <div className="bg-green-100 dark:bg-gray-900 rounded-3xl shadow-md border-2 border-blue-300 max-w-md mx-auto overflow-hidden">
      <div className="flex flex-col items-center px-6 pt-6 pb-8">
        <div className="mb-4">
          <Image
            src="/images/saivd-logo.png"
            alt="Saivd logo"
            className="h-10 w-auto"
            width={200}
            height={40}
            priority
          />
        </div>

        <div className="w-full mb-6">
          <div className="bg-blue-600 text-white text-center py-3 rounded-md font-bold text-sm tracking-wide">
            VERIFIED
            <div className="text-xs font-normal mt-1">Saivd Artist</div>
          </div>
        </div>

        <div className="flex flex-col items-center space-y-4">
          <ProfilePhoto photo={profile.photo} displayName={profile.display_name} />

          <div className="text-center space-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100">
              {profile.display_name || "Anonymous User"}
            </h1>
            <div className="h-px bg-blue-200" />
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {membershipSince ? `Saivd Member Since ${membershipSince}` : "Saivd Member"}
            </p>
            <p className="text-sm font-medium text-blue-700 dark:text-blue-300">Artist</p>
          </div>
        </div>

        <div className="w-full mt-6 space-y-4 text-left">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold tracking-wide text-blue-800 dark:text-blue-200">BIO</h3>
            <p className="text-sm text-gray-700 dark:text-gray-200 leading-relaxed max-w-lg mx-auto whitespace-pre-wrap">
              {profile.bio && profile.bio.trim().length > 0 ? profile.bio : "No bio available"}
            </p>
          </div>

          <div className="pt-4">
            <div className="flex items-center justify-center gap-3">
              <span className="sr-only">Social links</span>
              {profile.twitter_url && (
                <a
                  href={profile.twitter_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 w-8 rounded-md bg-blue-700 text-white flex items-center justify-center hover:bg-blue-800 transition-colors"
                  aria-label="Twitter profile">
                  <Twitter className="h-4 w-4" />
                </a>
              )}
              {profile.instagram_url && (
                <a
                  href={profile.instagram_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 w-8 rounded-md bg-blue-700 text-white flex items-center justify-center hover:bg-blue-800 transition-colors"
                  aria-label="Instagram profile">
                  <Instagram className="h-4 w-4" />
                </a>
              )}
              {profile.facebook_url && (
                <a
                  href={profile.facebook_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 w-8 rounded-md bg-blue-700 text-white flex items-center justify-center hover:bg-blue-800 transition-colors"
                  aria-label="Facebook profile">
                  <Facebook className="h-4 w-4" />
                </a>
              )}
              {profile.youtube_url && (
                <a
                  href={profile.youtube_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 w-8 rounded-md bg-blue-700 text-white flex items-center justify-center hover:bg-blue-800 transition-colors"
                  aria-label="YouTube channel">
                  <Youtube className="h-4 w-4" />
                </a>
              )}
              {profile.tiktok_url && (
                <a
                  href={profile.tiktok_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 w-8 rounded-md bg-blue-700 text-white flex items-center justify-center hover:bg-blue-800 transition-colors"
                  aria-label="TikTok profile">
                  <LinkIcon className="h-4 w-4" />
                </a>
              )}
              {profile.website_url && (
                <a
                  href={profile.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 w-8 rounded-md bg-blue-700 text-white flex items-center justify-center hover:bg-blue-800 transition-colors"
                  aria-label="Website">
                  <Globe className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProfilePhoto({photo, displayName}: {photo: string | null; displayName: string | null}) {
  const [imageError, setImageError] = useState(false);
  const [imageLoading, setImageLoading] = useState(true);

  const initials = displayName
    ? displayName
        .split(" ")
        .map((name) => name.charAt(0))
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "?";

  if (!photo || imageError) {
    return (
      <div
        className="w-24 h-24 sm:w-32 sm:h-32 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full mx-auto flex items-center justify-center shadow-lg"
        role="img"
        aria-label={`Profile photo placeholder for ${displayName || "user"}`}>
        <span className="text-white text-2xl sm:text-3xl font-bold">{initials}</span>
      </div>
    );
  }

  return (
    <div className="relative w-24 h-24 sm:w-32 sm:h-32 mx-auto">
      {imageLoading && (
        <div className="absolute inset-0 bg-blue-100 rounded-full flex items-center justify-center">
          <LoadingSpinner size="sm" />
        </div>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo}
        alt={`Profile photo of ${displayName || "user"}`}
        className="rounded-full object-cover w-full h-full shadow-lg ring-4 ring-blue-100"
        onLoad={() => setImageLoading(false)}
        onError={() => {
          setImageError(true);
          setImageLoading(false);
        }}
      />
    </div>
  );
}
