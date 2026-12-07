"use client";

import Link from "next/link";
import Image from "next/image";
import {useProfileEditor, BIO_MAX, DISPLAY_NAME_MIN, DISPLAY_NAME_MAX} from "@/hooks/useProfileEditor";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {Alert, AlertDescription} from "@/components/ui/alert";
import {LoadingSpinner} from "@/components/ui/loading-spinner";
import {Upload, X, User} from "lucide-react";
import {QrOverlayPositionPicker} from "@/components/presentation/QrOverlayPositionPicker";

export function ProfileEditorForm({profileHref = "/dashboard/profile"}: {profileHref?: string}) {
  const {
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
  } = useProfileEditor(profileHref);

  if (loading && !profile) {
    return (
      <div className="flex items-center justify-center p-8">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Edit profile</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Update your profile details and links</p>
        </div>
        <Button variant="outline" asChild>
          <Link href={profileHref}>Cancel</Link>
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 max-w-2xl">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={user?.email ?? ""} disabled aria-readonly="true" />
          <p className="text-xs text-muted-foreground">Email cannot be changed</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="displayName">Display name</Label>
          <Input
            id="displayName"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your display name"
            required
            minLength={DISPLAY_NAME_MIN}
            maxLength={DISPLAY_NAME_MAX}
            disabled={isSubmitting}
            aria-invalid={!!formError}
          />
        </div>

        {/* Photo upload */}
        <div className="space-y-2">
          <Label>Profile photo</Label>
          <div className="flex items-center gap-4">
            {/* Avatar preview */}
            <div className="relative w-20 h-20 rounded-full border-2 border-border overflow-hidden bg-muted flex items-center justify-center shrink-0">
              {displayedPhoto ? (
                <Image
                  src={displayedPhoto}
                  alt="Profile photo"
                  fill
                  className="object-cover"
                  unoptimized={displayedPhoto.startsWith("blob:") || displayedPhoto.includes("wasabisys.com") || displayedPhoto.includes("X-Amz-")}
                />
              ) : (
                <User className="w-8 h-8 text-muted-foreground" />
              )}
              {isUploadingPhoto && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                  <LoadingSpinner size="sm" />
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={handlePhotoFileChange}
                disabled={isUploadingPhoto || isSubmitting}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUploadingPhoto || isSubmitting}
                onClick={() => fileInputRef.current?.click()}>
                <Upload className="w-4 h-4 mr-2" />
                {displayedPhoto ? "Change photo" : "Upload photo"}
              </Button>
              {displayedPhoto && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isUploadingPhoto || isSubmitting}
                  onClick={handleRemovePhoto}
                  className="text-destructive hover:text-destructive">
                  <X className="w-4 h-4 mr-2" />
                  Remove photo
                </Button>
              )}
              <p className="text-xs text-muted-foreground">JPEG, PNG, WebP or GIF · max 50 KB</p>
            </div>
          </div>
          {photoUploadError && <p className="text-sm text-destructive">{photoUploadError}</p>}
        </div>

        {/* Creator logo — used on the revolving QR flip (defaults to SAIVD logo) */}
        <div className="space-y-2">
          <Label>Creator logo</Label>
          <p className="text-xs text-muted-foreground">
            Shown on the QR flip overlay. Defaults to the SAIVD logo until you upload your own.
          </p>
          <div className="flex items-center gap-4">
            <div className="relative w-20 h-20 rounded-md border-2 border-border overflow-hidden bg-muted flex items-center justify-center shrink-0">
              <Image
                src={displayedLogo}
                alt="Creator logo"
                fill
                className="object-contain p-1"
                unoptimized={
                  displayedLogo.startsWith("blob:") ||
                  displayedLogo.includes("wasabisys.com") ||
                  displayedLogo.includes("X-Amz-")
                }
              />
              {isUploadingLogo && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                  <LoadingSpinner size="sm" />
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <input
                ref={logoFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={handleLogoFileChange}
                disabled={isUploadingLogo || isSubmitting}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUploadingLogo || isSubmitting}
                onClick={() => logoFileInputRef.current?.click()}>
                <Upload className="w-4 h-4 mr-2" />
                {hasCustomLogo ? "Change logo" : "Upload logo"}
              </Button>
              {hasCustomLogo && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isUploadingLogo || isSubmitting}
                  onClick={handleRemoveLogo}
                  className="text-destructive hover:text-destructive">
                  <X className="w-4 h-4 mr-2" />
                  Reset to SAIVD logo
                </Button>
              )}
              <p className="text-xs text-muted-foreground">JPEG, PNG, WebP or GIF · max 50 KB</p>
            </div>
          </div>
          {logoUploadError && <p className="text-sm text-destructive">{logoUploadError}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="bio">Bio</Label>
          <textarea
            id="bio"
            rows={4}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="A short bio about you"
            maxLength={BIO_MAX}
            disabled={isSubmitting}
            className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:border-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
          />
          <p className="text-xs text-muted-foreground">
            {bio.length}/{BIO_MAX} characters
          </p>
        </div>

        <div className="border-t border-border pt-4">
          <QrOverlayPositionPicker
            value={qrOverlayPosition}
            onChange={setQrOverlayPosition}
            disabled={isSubmitting}
            idPrefix="profile-qr-overlay"
          />
        </div>

        <div className="border-t border-border pt-4 space-y-4">
          <h2 className="text-sm font-semibold text-foreground">Social & links</h2>
          <div className="grid gap-4 sm:grid-cols-1">
            <div className="space-y-2">
              <Label htmlFor="twitter_url">Twitter / X URL</Label>
              <Input
                id="twitter_url"
                type="url"
                value={twitterUrl}
                onChange={(e) => setTwitterUrl(e.target.value)}
                placeholder="https://twitter.com/username"
                disabled={isSubmitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="instagram_url">Instagram URL</Label>
              <Input
                id="instagram_url"
                type="url"
                value={instagramUrl}
                onChange={(e) => setInstagramUrl(e.target.value)}
                placeholder="https://instagram.com/username"
                disabled={isSubmitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="facebook_url">Facebook URL</Label>
              <Input
                id="facebook_url"
                type="url"
                value={facebookUrl}
                onChange={(e) => setFacebookUrl(e.target.value)}
                placeholder="https://facebook.com/username"
                disabled={isSubmitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="youtube_url">YouTube URL</Label>
              <Input
                id="youtube_url"
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://youtube.com/@channel"
                disabled={isSubmitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tiktok_url">TikTok URL</Label>
              <Input
                id="tiktok_url"
                type="url"
                value={tiktokUrl}
                onChange={(e) => setTiktokUrl(e.target.value)}
                placeholder="https://tiktok.com/@username"
                disabled={isSubmitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="website_url">Website URL</Label>
              <Input
                id="website_url"
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://example.com"
                disabled={isSubmitting}
              />
            </div>
          </div>
        </div>

        {formError && (
          <Alert variant="destructive">
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}

        {error && !formError && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="flex gap-3">
          <Button type="submit" disabled={isSubmitting || loading || isUploadingPhoto}>
            {isSubmitting ? (
              <>
                <LoadingSpinner size="sm" className="mr-2" />
                Saving...
              </>
            ) : (
              "Save changes"
            )}
          </Button>
          <Button type="button" variant="outline" asChild>
            <Link href={profileHref}>Cancel</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
