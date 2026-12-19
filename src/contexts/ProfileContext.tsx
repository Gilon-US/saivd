"use client";

import {createContext, useContext, useState, useEffect, useCallback, ReactNode} from "react";
import {useAuth} from "@/contexts/AuthContext";
import {useToast} from "@/hooks/useToast";
import type {AppRole} from "@/lib/app-role";
import type {QrOverlayPosition} from "@/lib/presentation-qr/position";

// Define the profile type
export interface Profile {
  id: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  photo: string | null;
  logo: string | null;
  bio: string | null;
  numeric_user_id: number | null;
  twitter_url: string | null;
  instagram_url: string | null;
  facebook_url: string | null;
  youtube_url: string | null;
  tiktok_url: string | null;
  website_url: string | null;
  qr_overlay_position: QrOverlayPosition;
  role: AppRole;
  plan: string | null;
  plan_ends_at: string | null;
  created_at: string;
  updated_at: string;
}

// Define the context type
interface ProfileContextType {
  profile: Profile | null;
  loading: boolean;
  error: string | null;
  initialized: boolean;
  updateProfile: (data: Partial<Profile>) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

// Create the context
const ProfileContext = createContext<ProfileContextType | undefined>(undefined);

// Provider component
export function ProfileProvider({children}: {children: ReactNode}) {
  const {user} = useAuth();
  const {toast} = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [initialized, setInitialized] = useState<boolean>(false);

  // Function to refresh profile data
  const refreshProfile = useCallback(async () => {
    if (!user) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/profile");
      const result = await response.json();

      if (result.success) {
        setProfile(result.data as Profile);
      } else {
        setError(result.error);
        toast({
          title: "Error loading profile",
          description: result.error,
          variant: "error",
        });
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to load profile";
      setError(errorMessage);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "error",
      });
    } finally {
      setLoading(false);
      setInitialized(true);
    }
  }, [user, toast]);

  // Function to update profile
  const updateProfile = useCallback(
    async (data: Partial<Profile>) => {
      if (!user) return;

      setLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/profile", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(data),
        });

        const result = await response.json();

        if (result.success) {
          setProfile(result.data as Profile);
          toast({
            title: "Profile updated",
            description: "Your profile has been updated successfully.",
            variant: "success",
          });
        } else {
          setError(result.error);
          toast({
            title: "Update failed",
            description: result.error,
            variant: "error",
          });
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Failed to update profile";
        setError(errorMessage);
        toast({
          title: "Error",
          description: errorMessage,
          variant: "error",
        });
      } finally {
        setLoading(false);
      }
    },
    [user, toast]
  );

  // Fetch profile when user changes
  useEffect(() => {
    if (user) {
      refreshProfile();
    } else {
      setProfile(null);
      setInitialized(true);
    }
  }, [user, refreshProfile]);

  return (
    <ProfileContext.Provider
      value={{
        profile,
        loading,
        error,
        initialized,
        updateProfile,
        refreshProfile,
      }}>
      {children}
    </ProfileContext.Provider>
  );
}

// Custom hook to use the profile context
export function useProfile() {
  const context = useContext(ProfileContext);

  if (context === undefined) {
    throw new Error("useProfile must be used within a ProfileProvider");
  }

  return context;
}

const EMPTY_PROFILE_CONTEXT: ProfileContextType = {
  profile: null,
  loading: false,
  error: null,
  initialized: false,
  updateProfile: async () => {},
  refreshProfile: async () => {},
};

/**
 * Like useProfile(), but returns a safe default when no ProfileProvider is
 * present (e.g. public /v/ and /embed/ pages). Avoids the throw that
 * useProfile() uses to catch missing providers in dashboard code.
 */
export function useOptionalProfile(): ProfileContextType {
  const context = useContext(ProfileContext);
  return context ?? EMPTY_PROFILE_CONTEXT;
}
