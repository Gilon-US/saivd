"use client";

/**
 * Artists edit-profile UI. Same data path as the shared ProfileEditorForm
 * (useProfileEditor) — presentation only, styled like the other /artists pages.
 */

import Link from "next/link";
import Image from "next/image";
import { UploadIcon, UserIcon, XIcon } from "lucide-react";
import {
  useProfileEditor,
  BIO_MAX,
  DISPLAY_NAME_MIN,
  DISPLAY_NAME_MAX,
} from "@/hooks/useProfileEditor";
import { content, fill } from "../content";
import styles from "../pilot.module.css";
import { Shell, Eyebrow, cx } from "../ui";

const PROFILE_HREF = "/artists/profile";

export default function EditProfileScreen() {
  const c = content.editProfile;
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
    qrOverlayPosition: _qrOverlayPosition,
    setQrOverlayPosition: _setQrOverlayPosition,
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
  } = useProfileEditor(PROFILE_HREF);

  if (loading && !profile) {
    return (
      <Shell showMockBanner={false}>
        <section className={styles.pageTopSection}>
          <div className={cx(styles.container, styles.stack)}>
            <div className={cx(styles.stack, styles.editProfileStack)}>
              <div>
                <Eyebrow>{c.eyebrow}</Eyebrow>
                <h1 className={styles.h1}>{c.title}</h1>
              </div>
              <p className={styles.p}>{c.loading}</p>
            </div>
          </div>
        </section>
      </Shell>
    );
  }

  return (
    <Shell showMockBanner={false}>
      <section className={styles.pageTopSection}>
        <div className={cx(styles.container, styles.stack)}>
          <div className={cx(styles.stack, styles.editProfileStack)}>
            <div className={styles.libHead}>
              <div className={styles.libHeadMain}>
                <Eyebrow>{c.eyebrow}</Eyebrow>
                <h1 className={styles.h1}>{c.title}</h1>
                <p className={styles.lede}>{c.intro}</p>
              </div>
              <div className={styles.libHeadSide}>
                <Link href={PROFILE_HREF} className={cx(styles.btn, styles.btnGhost)}>
                  {c.cancel}
                </Link>
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              className={cx(styles.card, styles.cardTint, styles.editProfileForm)}
            >
            <label className={styles.field} htmlFor="artists-edit-email">
              <span className={styles.label}>{c.email}</span>
              <input
                id="artists-edit-email"
                className={styles.input}
                type="email"
                value={user?.email ?? ""}
                disabled
                aria-readonly="true"
              />
              <span className={styles.editFieldHint}>{c.emailHint}</span>
            </label>

            <label className={styles.field} htmlFor="artists-edit-display-name">
              <span className={styles.label}>{c.displayName}</span>
              <input
                id="artists-edit-display-name"
                className={styles.input}
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={c.displayNamePlaceholder}
                required
                minLength={DISPLAY_NAME_MIN}
                maxLength={DISPLAY_NAME_MAX}
                disabled={isSubmitting}
                aria-invalid={!!formError}
                autoComplete="nickname"
              />
            </label>

            <div className={styles.field}>
              <span className={styles.label}>{c.photo}</span>
              <div className={styles.editMediaRow}>
                <div className={styles.editAvatar}>
                  {displayedPhoto ? (
                    <Image
                      src={displayedPhoto}
                      alt=""
                      fill
                      className={styles.editMediaImg}
                      unoptimized={
                        displayedPhoto.startsWith("blob:") ||
                        displayedPhoto.includes("wasabisys.com") ||
                        displayedPhoto.includes("X-Amz-")
                      }
                    />
                  ) : (
                    <UserIcon className={styles.editMediaFallback} aria-hidden="true" />
                  )}
                  {isUploadingPhoto ? (
                    <span className={styles.editMediaBusy} aria-hidden="true" />
                  ) : null}
                </div>
                <div className={styles.editMediaActions}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className={styles.visuallyHidden}
                    onChange={handlePhotoFileChange}
                    disabled={isUploadingPhoto || isSubmitting}
                  />
                  <button
                    type="button"
                    className={cx(styles.btn, styles.btnGhost)}
                    disabled={isUploadingPhoto || isSubmitting}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <UploadIcon className="h-4 w-4" aria-hidden="true" />
                    {displayedPhoto ? c.changePhoto : c.uploadPhoto}
                  </button>
                  {displayedPhoto ? (
                    <button
                      type="button"
                      className={styles.textButton}
                      disabled={isUploadingPhoto || isSubmitting}
                      onClick={handleRemovePhoto}
                    >
                      <XIcon className="h-4 w-4" aria-hidden="true" />
                      {c.removePhoto}
                    </button>
                  ) : null}
                  <span className={styles.editFieldHint}>{c.photoHint}</span>
                </div>
              </div>
              {photoUploadError ? (
                <p className={styles.editFormError} role="alert">
                  {photoUploadError}
                </p>
              ) : null}
            </div>

            <div className={styles.field}>
              <span className={styles.label}>{c.logo}</span>
              <span className={styles.editFieldHint}>{c.logoHint}</span>
              <div className={styles.editMediaRow}>
                <div className={cx(styles.editAvatar, styles.editLogo)}>
                  <Image
                    src={displayedLogo}
                    alt=""
                    fill
                    className={styles.editLogoImg}
                    unoptimized={
                      displayedLogo.startsWith("blob:") ||
                      displayedLogo.includes("wasabisys.com") ||
                      displayedLogo.includes("X-Amz-")
                    }
                  />
                  {isUploadingLogo ? (
                    <span className={styles.editMediaBusy} aria-hidden="true" />
                  ) : null}
                </div>
                <div className={styles.editMediaActions}>
                  <input
                    ref={logoFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className={styles.visuallyHidden}
                    onChange={handleLogoFileChange}
                    disabled={isUploadingLogo || isSubmitting}
                  />
                  <button
                    type="button"
                    className={cx(styles.btn, styles.btnGhost)}
                    disabled={isUploadingLogo || isSubmitting}
                    onClick={() => logoFileInputRef.current?.click()}
                  >
                    <UploadIcon className="h-4 w-4" aria-hidden="true" />
                    {hasCustomLogo ? c.changeLogo : c.uploadLogo}
                  </button>
                  {hasCustomLogo ? (
                    <button
                      type="button"
                      className={styles.textButton}
                      disabled={isUploadingLogo || isSubmitting}
                      onClick={handleRemoveLogo}
                    >
                      <XIcon className="h-4 w-4" aria-hidden="true" />
                      {c.resetLogo}
                    </button>
                  ) : null}
                  <span className={styles.editFieldHint}>{c.logoFileHint}</span>
                </div>
              </div>
              {logoUploadError ? (
                <p className={styles.editFormError} role="alert">
                  {logoUploadError}
                </p>
              ) : null}
            </div>

            <label className={styles.field} htmlFor="artists-edit-bio">
              <span className={styles.label}>{c.bio}</span>
              <textarea
                id="artists-edit-bio"
                className={styles.input}
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={c.bioPlaceholder}
                maxLength={BIO_MAX}
                disabled={isSubmitting}
              />
              <span className={styles.editFieldHint}>
                {fill(c.bioCount, { count: bio.length, max: BIO_MAX })}
              </span>
            </label>

            <div className={styles.editSection}>
              <div className={styles.editQrWrap}>
                <p className={styles.label}>QR overlay</p>
                <button type="button" className={cx(styles.btn, styles.btnGhost)} disabled>
                  Public link coming soon
                </button>
                <p className={styles.editFieldHint}>
                  Public profile QR on watermarked images is paused until viewer links ship.
                </p>
              </div>
            </div>

            <div className={styles.editSection}>
              <h2 className={styles.h3}>{c.socialTitle}</h2>
              <label className={styles.field} htmlFor="artists-edit-twitter">
                <span className={styles.label}>{c.twitter}</span>
                <input
                  id="artists-edit-twitter"
                  className={styles.input}
                  type="url"
                  value={twitterUrl}
                  onChange={(e) => setTwitterUrl(e.target.value)}
                  placeholder="https://twitter.com/username"
                  disabled={isSubmitting}
                />
              </label>
              <label className={styles.field} htmlFor="artists-edit-instagram">
                <span className={styles.label}>{c.instagram}</span>
                <input
                  id="artists-edit-instagram"
                  className={styles.input}
                  type="url"
                  value={instagramUrl}
                  onChange={(e) => setInstagramUrl(e.target.value)}
                  placeholder="https://instagram.com/username"
                  disabled={isSubmitting}
                />
              </label>
              <label className={styles.field} htmlFor="artists-edit-facebook">
                <span className={styles.label}>{c.facebook}</span>
                <input
                  id="artists-edit-facebook"
                  className={styles.input}
                  type="url"
                  value={facebookUrl}
                  onChange={(e) => setFacebookUrl(e.target.value)}
                  placeholder="https://facebook.com/username"
                  disabled={isSubmitting}
                />
              </label>
              <label className={styles.field} htmlFor="artists-edit-youtube">
                <span className={styles.label}>{c.youtube}</span>
                <input
                  id="artists-edit-youtube"
                  className={styles.input}
                  type="url"
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="https://youtube.com/@channel"
                  disabled={isSubmitting}
                />
              </label>
              <label className={styles.field} htmlFor="artists-edit-tiktok">
                <span className={styles.label}>{c.tiktok}</span>
                <input
                  id="artists-edit-tiktok"
                  className={styles.input}
                  type="url"
                  value={tiktokUrl}
                  onChange={(e) => setTiktokUrl(e.target.value)}
                  placeholder="https://tiktok.com/@username"
                  disabled={isSubmitting}
                />
              </label>
              <label className={styles.field} htmlFor="artists-edit-website">
                <span className={styles.label}>{c.website}</span>
                <input
                  id="artists-edit-website"
                  className={styles.input}
                  type="url"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://example.com"
                  disabled={isSubmitting}
                />
              </label>
            </div>

            {formError ? (
              <p className={styles.editFormError} role="alert">
                {formError}
              </p>
            ) : null}
            {error && !formError ? (
              <p className={styles.editFormError} role="alert">
                {error}
              </p>
            ) : null}

            <div className={styles.editActions}>
              <button
                type="submit"
                className={cx(styles.btn, styles.btnPrimary)}
                disabled={isSubmitting || loading || isUploadingPhoto}
              >
                {isSubmitting ? c.saving : c.save}
              </button>
              <Link href={PROFILE_HREF} className={cx(styles.btn, styles.btnGhost)}>
                {c.cancel}
              </Link>
            </div>
            </form>
          </div>
        </div>
      </section>
    </Shell>
  );
}
