"use client";

import {useEffect, useRef, useState} from "react";
import {useRouter} from "next/navigation";
import {useAuth} from "@/contexts/AuthContext";
import {useProfile} from "@/contexts/ProfileContext";
import {
  DEFAULT_QR_OVERLAY_POSITION,
  parseQrOverlayPosition,
  type QrOverlayPosition,
} from "@/lib/presentation-qr/position";

export const BIO_MAX = 500;
export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 100;
const MAX_PHOTO_BYTES = 50 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const DEFAULT_CREATOR_LOGO = "/images/saivd-logo.png";

function isValidUrl(s: string): boolean {
  try {
    new URL(s);
    return true;
  } catch {
    return false;
  }
}

/** Returns true only for URLs that can safely be passed to <Image src>. */
function isDisplayableUrl(s: string | null | undefined): boolean {
  if (!s) return false;
  return s.startsWith("http://") || s.startsWith("https://") || s.startsWith("blob:") || s.startsWith("/");
}

function getProfileDefaults(profile: {display_name?: string | null; photo?: string | null; logo?: string | null; bio?: string | null; qr_overlay_position?: string | null; twitter_url?: string | null; instagram_url?: string | null; facebook_url?: string | null; youtube_url?: string | null; tiktok_url?: string | null; website_url?: string | null} | null) {
  return {
    displayName: profile?.display_name ?? "",
    photo: profile?.photo ?? "",
    logo: profile?.logo ?? "",
    bio: profile?.bio ?? "",
    qrOverlayPosition: parseQrOverlayPosition(profile?.qr_overlay_position),
    twitterUrl: profile?.twitter_url ?? "",
    instagramUrl: profile?.instagram_url ?? "",
    facebookUrl: profile?.facebook_url ?? "",
    youtubeUrl: profile?.youtube_url ?? "",
    tiktokUrl: profile?.tiktok_url ?? "",
    websiteUrl: profile?.website_url ?? "",
  };
}

/** Photo, logo, and profile save. `profileHref` is where save and cancel send the user. */
export function useProfileEditor(profileHref: string) {
  const router = useRouter();
  const {user} = useAuth();
  const {profile, loading, error, updateProfile, refreshProfile} = useProfile();

  const defaults = getProfileDefaults(profile);
  const [displayName, setDisplayName] = useState(defaults.displayName);
  const [photo, setPhoto] = useState(defaults.photo);
  const [logo, setLogo] = useState(defaults.logo);
  const [bio, setBio] = useState(defaults.bio);
  const [twitterUrl, setTwitterUrl] = useState(defaults.twitterUrl);
  const [instagramUrl, setInstagramUrl] = useState(defaults.instagramUrl);
  const [facebookUrl, setFacebookUrl] = useState(defaults.facebookUrl);
  const [youtubeUrl, setYoutubeUrl] = useState(defaults.youtubeUrl);
  const [tiktokUrl, setTiktokUrl] = useState(defaults.tiktokUrl);
  const [websiteUrl, setWebsiteUrl] = useState(defaults.websiteUrl);
  const [qrOverlayPosition, setQrOverlayPosition] = useState<QrOverlayPosition>(
    defaults.qrOverlayPosition ?? DEFAULT_QR_OVERLAY_POSITION,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoUploadError, setPhotoUploadError] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const [localLogoPreview, setLocalLogoPreview] = useState<string | null>(null);
  const logoFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    refreshProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name ?? "");
      setPhoto(isDisplayableUrl(profile.photo) ? (profile.photo ?? "") : "");
      setLogo(isDisplayableUrl(profile.logo) ? (profile.logo ?? "") : "");
      setBio(profile.bio ?? "");
      setTwitterUrl(profile.twitter_url ?? "");
      setInstagramUrl(profile.instagram_url ?? "");
      setFacebookUrl(profile.facebook_url ?? "");
      setYoutubeUrl(profile.youtube_url ?? "");
      setTiktokUrl(profile.tiktok_url ?? "");
      setWebsiteUrl(profile.website_url ?? "");
      setQrOverlayPosition(parseQrOverlayPosition(profile.qr_overlay_position));
    }
  }, [profile]);

  useEffect(() => {
    return () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
      if (localLogoPreview) URL.revokeObjectURL(localLogoPreview);
    };
  }, [localPreview, localLogoPreview]);

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoUploadError(null);

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setPhotoUploadError("Unsupported file type. Use JPEG, PNG, WebP, or GIF.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoUploadError("Image must be 50 KB or smaller.");
      return;
    }

    const preview = URL.createObjectURL(file);
    if (localPreview) URL.revokeObjectURL(localPreview);
    setLocalPreview(preview);

    setIsUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);

      const res = await fetch("/api/profile/photo", {method: "POST", body: fd});
      const json = await res.json();

      if (!res.ok || !json.success) {
        setPhotoUploadError(json.error ?? "Upload failed");
        setLocalPreview(null);
        return;
      }

      await refreshProfile();
      setLocalPreview(null);
    } catch {
      setPhotoUploadError("Upload failed. Please try again.");
      setLocalPreview(null);
    } finally {
      setIsUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemovePhoto = async () => {
    setPhotoUploadError(null);
    setLocalPreview(null);
    setIsUploadingPhoto(true);
    try {
      const res = await fetch("/api/profile/photo", {method: "DELETE"});
      const json = await res.json();
      if (!res.ok || !json.success) {
        setPhotoUploadError(json.error ?? "Failed to remove photo");
        return;
      }
      setPhoto("");
      await refreshProfile();
    } catch {
      setPhotoUploadError("Failed to remove photo. Please try again.");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLogoUploadError(null);

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setLogoUploadError("Unsupported file type. Use JPEG, PNG, WebP, or GIF.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setLogoUploadError("Image must be 50 KB or smaller.");
      return;
    }

    const preview = URL.createObjectURL(file);
    if (localLogoPreview) URL.revokeObjectURL(localLogoPreview);
    setLocalLogoPreview(preview);

    setIsUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append("file", file);

      const res = await fetch("/api/profile/logo", {method: "POST", body: fd});
      const json = await res.json();

      if (!res.ok || !json.success) {
        setLogoUploadError(json.error ?? "Upload failed");
        setLocalLogoPreview(null);
        return;
      }

      await refreshProfile();
      setLocalLogoPreview(null);
    } catch {
      setLogoUploadError("Upload failed. Please try again.");
      setLocalLogoPreview(null);
    } finally {
      setIsUploadingLogo(false);
      if (logoFileInputRef.current) logoFileInputRef.current.value = "";
    }
  };

  const handleRemoveLogo = async () => {
    setLogoUploadError(null);
    setLocalLogoPreview(null);
    setIsUploadingLogo(true);
    try {
      const res = await fetch("/api/profile/logo", {method: "DELETE"});
      const json = await res.json();
      if (!res.ok || !json.success) {
        setLogoUploadError(json.error ?? "Failed to remove logo");
        return;
      }
      setLogo("");
      await refreshProfile();
    } catch {
      setLogoUploadError("Failed to remove logo. Please try again.");
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const rawPhoto = localPreview ?? photo;
  const displayedPhoto = isDisplayableUrl(rawPhoto) ? rawPhoto : null;
  const rawLogo = localLogoPreview ?? logo;
  const hasCustomLogo = isDisplayableUrl(rawLogo);
  const displayedLogo = hasCustomLogo ? rawLogo : DEFAULT_CREATOR_LOGO;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedDisplayName = displayName.trim();
    if (trimmedDisplayName.length < DISPLAY_NAME_MIN) {
      setFormError("Display name must be at least 2 characters");
      return;
    }
    if (trimmedDisplayName.length > DISPLAY_NAME_MAX) {
      setFormError("Display name cannot exceed 100 characters");
      return;
    }
    if (bio.length > BIO_MAX) {
      setFormError("Bio cannot exceed 500 characters");
      return;
    }

    const urlFields = [
      {value: twitterUrl.trim(), name: "Twitter URL"},
      {value: instagramUrl.trim(), name: "Instagram URL"},
      {value: facebookUrl.trim(), name: "Facebook URL"},
      {value: youtubeUrl.trim(), name: "YouTube URL"},
      {value: tiktokUrl.trim(), name: "TikTok URL"},
      {value: websiteUrl.trim(), name: "Website URL"},
    ];
    for (const {value, name} of urlFields) {
      if (value && !isValidUrl(value)) {
        setFormError(`${name} must be a valid URL`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await updateProfile({
        display_name: trimmedDisplayName,
        bio: bio.trim() || null,
        twitter_url: twitterUrl.trim() || null,
        instagram_url: instagramUrl.trim() || null,
        facebook_url: facebookUrl.trim() || null,
        youtube_url: youtubeUrl.trim() || null,
        tiktok_url: tiktokUrl.trim() || null,
        website_url: websiteUrl.trim() || null,
        qr_overlay_position: qrOverlayPosition,
      });
      router.push(profileHref);
    } catch {
      setFormError("Failed to update profile");
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    user,
    profile,
    loading,
    error,
    displayName,
    setDisplayName,
    bio,
    setBio,
    twitterUrl,
    setTwitterUrl,
    instagramUrl,
    setInstagramUrl,
    facebookUrl,
    setFacebookUrl,
    youtubeUrl,
    setYoutubeUrl,
    tiktokUrl,
    setTiktokUrl,
    websiteUrl,
    setWebsiteUrl,
    qrOverlayPosition,
    setQrOverlayPosition,
    formError,
    isSubmitting,
    isUploadingPhoto,
    photoUploadError,
    fileInputRef,
    isUploadingLogo,
    logoUploadError,
    logoFileInputRef,
    displayedPhoto,
    displayedLogo,
    hasCustomLogo,
    handlePhotoFileChange,
    handleRemovePhoto,
    handleLogoFileChange,
    handleRemoveLogo,
    handleSubmit,
  };
}
