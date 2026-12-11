"use client";

/**
 * Public-facing artist profile for the signed-in account: name, photo, bio,
 * social links from useProfile, and an opt-in Work gallery (On profile only).
 * Featuring uses show_on_profile from the list API (default off). localStorage
 * remains only as a fallback via onProfileFeatured when the column is absent.
 */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useProfile } from "@/contexts/ProfileContext";
import { useVideos } from "@/hooks/useVideos";
import { useImages } from "@/hooks/useImages";
import styles from "../pilot.module.css";
import { Shell, Eyebrow, cx } from "../ui";
import { LibraryToolbar } from "../LibraryToolbar";
import { LibraryPagination, type LibraryPageSize } from "../LibraryPagination";
import {
  ProfilePublicWorkGrid,
  imageToPublicWorkItem,
  videoToPublicWorkItem,
} from "../ProfilePublicWorkGrid";
import { useOnProfileFeatured } from "../onProfileFeatured";
import {
  EMPTY_PANEL_FILTERS,
  collectFileTypeLabels,
  filterLibraryItems,
  libraryFiltersActive,
  recordsHaveDuration,
  type PanelFilters,
  type SortOption,
} from "../dashLibraryUtils";

type MediaTab = "videos" | "images";

/** Extra fields present on /api/videos payloads (select *) but not on the Video type. */
type VideoApiExtras = {
  filesize?: number | null;
  content_type?: string | null;
  duration?: number | null;
};

type VideoWithExtras = ReturnType<typeof useVideos>["videos"][number] & VideoApiExtras;

type SocialLink = {
  key: string;
  label: string;
  href: string;
};

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function trimUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export default function ProfileScreen() {
  const { profile, loading: profileLoading } = useProfile();
  const ownerId = profile?.id ?? null;
  const { isFeatured, revision: onProfileRevision } = useOnProfileFeatured(ownerId);
  const [statementOpen, setStatementOpen] = useState(false);
  const [tab, setTab] = useState<MediaTab>("videos");
  const [query, setQuery] = useState("");
  const [panel, setPanel] = useState<PanelFilters>(EMPTY_PANEL_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sort, setSort] = useState<SortOption>("newest");
  const [pageSize, setPageSize] = useState<LibraryPageSize>(20);
  const [videoPage, setVideoPage] = useState(1);
  const [imagePage, setImagePage] = useState(1);

  const {
    videos,
    isLoading: videosLoading,
    error: videosError,
    pagination: videosPagination,
  } = useVideos({
    page: videoPage,
    limit: pageSize,
    sortBy: "upload_date",
    sortOrder: "desc",
    showOnProfile: true,
  });
  const {
    images,
    isLoading: imagesLoading,
    error: imagesError,
    pagination: imagesPagination,
  } = useImages({ page: imagePage, limit: pageSize, showOnProfile: true });

  const displayName = profile?.display_name?.trim() || profile?.email?.trim() || "Artist";
  const avatarSrc = profile?.avatar_url || profile?.photo || null;
  const bio = profile?.bio?.trim() || null;
  // Profile type has no cv_url / statement / about fields today.
  const artistStatement: string | null = null;
  const cvUrl: string | null = null;

  const socials = useMemo(() => {
    const links: SocialLink[] = [];
    const pairs: { key: string; label: string; href: string | null }[] = [
      { key: "instagram", label: "Instagram", href: trimUrl(profile?.instagram_url) },
      { key: "x", label: "X", href: trimUrl(profile?.twitter_url) },
      { key: "facebook", label: "Facebook", href: trimUrl(profile?.facebook_url) },
      { key: "youtube", label: "YouTube", href: trimUrl(profile?.youtube_url) },
      { key: "tiktok", label: "TikTok", href: trimUrl(profile?.tiktok_url) },
      { key: "website", label: "Website", href: trimUrl(profile?.website_url) },
    ];
    for (const pair of pairs) {
      if (pair.href) links.push({ key: pair.key, label: pair.label, href: pair.href });
    }
    return links;
  }, [profile]);

  const videosWithExtras = videos as VideoWithExtras[];
  const featuredVideos = useMemo(
    () => videosWithExtras.filter((video) => isFeatured(video, "video")),
    [videosWithExtras, isFeatured, onProfileRevision],
  );
  const featuredImages = useMemo(
    () => images.filter((image) => isFeatured(image, "image")),
    [images, isFeatured, onProfileRevision],
  );

  const showLengthFilter = tab === "videos" && recordsHaveDuration(featuredVideos);

  const videoTypeOptions = useMemo(
    () =>
      collectFileTypeLabels(
        featuredVideos.map((v) => ({ filename: v.filename, content_type: v.content_type })),
      ),
    [featuredVideos],
  );
  const imageTypeOptions = useMemo(
    () =>
      collectFileTypeLabels(
        featuredImages.map((img) => ({ filename: img.filename, content_type: img.content_type })),
      ),
    [featuredImages],
  );
  const fileTypeOptions = tab === "videos" ? videoTypeOptions : imageTypeOptions;

  const filtersOn = libraryFiltersActive({ query, panel, sort });

  const filteredVideos = useMemo(
    () =>
      filterLibraryItems(featuredVideos, {
        query,
        panel: {
          ...panel,
          lengthBuckets: showLengthFilter ? panel.lengthBuckets : [],
        },
        sort,
        getDate: (v) => v.upload_date,
        getContentType: (v) => v.content_type,
        getBytes: (v) => v.filesize,
        getDurationSeconds: (v) => v.duration,
      }),
    [featuredVideos, query, panel, sort, showLengthFilter],
  );

  const filteredImages = useMemo(
    () =>
      filterLibraryItems(featuredImages, {
        query,
        panel: { ...panel, lengthBuckets: [] },
        sort,
        getDate: (img) => img.created_at,
        getContentType: (img) => img.content_type,
        getBytes: (img) => img.file_size,
      }),
    [featuredImages, query, panel, sort],
  );

  const activeFiltered = tab === "videos" ? filteredVideos : filteredImages;
  const activeTotal = tab === "videos" ? featuredVideos.length : featuredImages.length;
  const activePage = tab === "videos" ? videoPage : imagePage;
  const activeTotalPages =
    tab === "videos" ? videosPagination.totalPages : imagesPagination.totalPages;
  const activeVaultTotal =
    tab === "videos" ? videosPagination.total : imagesPagination.total;

  useEffect(() => {
    const maxVideoPage = Math.max(1, videosPagination.totalPages || 1);
    if (videoPage > maxVideoPage) setVideoPage(maxVideoPage);
  }, [videoPage, videosPagination.totalPages]);
  useEffect(() => {
    const maxImagePage = Math.max(1, imagesPagination.totalPages || 1);
    if (imagePage > maxImagePage) setImagePage(maxImagePage);
  }, [imagePage, imagesPagination.totalPages]);

  const handlePageSizeChange = (next: LibraryPageSize) => {
    setPageSize(next);
    setVideoPage(1);
    setImagePage(1);
  };

  const handlePageChange = (next: number) => {
    if (tab === "videos") setVideoPage(next);
    else setImagePage(next);
  };

  const clearPanelFilters = () => setPanel(EMPTY_PANEL_FILTERS);

  const clearAllFilters = () => {
    setQuery("");
    setPanel(EMPTY_PANEL_FILTERS);
    setSort("newest");
    setFilterOpen(false);
  };

  const publicItems =
    tab === "videos"
      ? filteredVideos.map(videoToPublicWorkItem)
      : filteredImages.map(imageToPublicWorkItem);

  const showFilteredEmpty =
    filtersOn && activeFiltered.length === 0 && !(tab === "videos" ? videosLoading : imagesLoading);

  return (
    <Shell showMockBanner={false}>
      <section className={cx(styles.band, styles.profileHeroBand)}>
        <div className={styles.container}>
          <div className={styles.profileHead}>
            <div className={styles.profilePhoto}>
              <span
                className={cx(styles.avatar, styles.avatarPhoto, styles.avatarLg)}
                aria-hidden={avatarSrc ? true : undefined}
              >
                {avatarSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarSrc} alt="" className={styles.avatarImg} />
                ) : (
                  <span className={styles.profileAvatarInitials} aria-hidden="true">
                    {initialsFromName(displayName)}
                  </span>
                )}
              </span>
              {!avatarSrc ? (
                <span className={styles.visuallyHidden}>{displayName}</span>
              ) : null}
            </div>

            <div className={styles.profileName}>
              <Eyebrow>Artist</Eyebrow>
              <h1 className={styles.profileHeroName}>{displayName}</h1>
              {bio ? (
                <p className={styles.profileBio}>{bio}</p>
              ) : (
                <p className={styles.profileEmptyHint}>
                  Add a short bio so visitors know who you are.{" "}
                  <Link href="/artists/profile/edit" className={styles.profileEmptyLink}>
                    Edit profile
                  </Link>
                </p>
              )}
              <div className={styles.profileStatement}>
                <button
                  type="button"
                  className={styles.profileStatementToggle}
                  aria-expanded={statementOpen}
                  onClick={() => setStatementOpen((open) => !open)}
                >
                  {statementOpen ? "Hide artist statement" : "Artist statement"}
                </button>
                {statementOpen ? (
                  artistStatement ? (
                    <div className={styles.profileStatementBody}>
                      <p className={styles.profileStatementText}>{artistStatement}</p>
                      {cvUrl ? (
                        <a
                          href={cvUrl}
                          className={styles.profileCvLink}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Download CV
                        </a>
                      ) : null}
                    </div>
                  ) : (
                    <div className={styles.profileStatementBody}>
                      <p className={styles.profileEmptyHint}>
                        No artist statement or CV is on this profile yet. The edit screen
                        does not offer those fields today.{" "}
                        <Link href="/artists/profile/edit" className={styles.profileEmptyLink}>
                          Edit profile
                        </Link>
                      </p>
                    </div>
                  )
                ) : null}
              </div>
            </div>

            <div className={styles.profileText}>
              {socials.length > 0 ? (
                <div className={styles.profileSocials} role="group" aria-label="Social links">
                  {socials.map((link) => (
                    <a
                      key={link.key}
                      href={link.href}
                      className={styles.profileSocialBtn}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {link.label}
                    </a>
                  ))}
                </div>
              ) : (
                <p className={styles.profileEmptyHint}>
                  Add Instagram, X, website, or other links so visitors can follow your work.{" "}
                  <Link href="/artists/profile/edit" className={styles.profileEmptyLink}>
                    Edit profile
                  </Link>
                </p>
              )}
            </div>

            <div className={styles.profileActions}>
              <Link
                href="/artists/profile/edit"
                className={cx(styles.btn, styles.btnPrimary, styles.btnLg, styles.btnBlock)}
              >
                Edit profile
              </Link>
              <Link
                href="/artists/dashboard"
                className={cx(styles.btn, styles.btnGhost, styles.btnLg, styles.btnBlock)}
              >
                Open dashboard
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className={cx(styles.section, styles.profileWorkSection)}>
        <div className={cx(styles.container, styles.stack, styles.libStack, styles.profileLibStack)}>
          <div className={cx(styles.libHead, styles.profileLibHead)}>
            <div className={styles.libHeadMain}>
              <Eyebrow>Work</Eyebrow>
            </div>
          </div>

          <LibraryToolbar
            searchId="profile-library-search"
            query={query}
            onQueryChange={setQuery}
            sort={sort}
            onSortChange={setSort}
            filterOpen={filterOpen}
            onFilterOpenChange={setFilterOpen}
            panel={panel}
            onPanelChange={setPanel}
            onClearPanel={clearPanelFilters}
            fileTypeOptions={fileTypeOptions}
            showLength={showLengthFilter}
            viewMode="full"
            onViewModeChange={() => {}}
            showViewToggle={false}
          />

          {filtersOn ? (
            <div className={styles.libShowing}>
              <span>
                Showing {activeFiltered.length} of {activeTotal}
                <span aria-hidden="true"> · </span>
              </span>
              <button type="button" className={styles.libClearAll} onClick={clearAllFilters}>
                Clear all
              </button>
            </div>
          ) : null}

          <div className={styles.libTabsRow}>
            <div className={styles.tabs} role="tablist" aria-label="Media">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "videos"}
                aria-label="Videos"
                className={cx(styles.tab, tab === "videos" && styles.tabOn)}
                onClick={() => setTab("videos")}
              >
                Videos
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "images"}
                aria-label="Images"
                className={cx(styles.tab, tab === "images" && styles.tabOn)}
                onClick={() => {
                  setTab("images");
                  setPanel((prev) =>
                    prev.lengthBuckets.length ? { ...prev, lengthBuckets: [] } : prev,
                  );
                }}
              >
                Images
              </button>
            </div>
            <LibraryPagination
              page={activePage}
              totalPages={activeTotalPages}
              total={activeVaultTotal}
              pageSize={pageSize}
              itemLabel={tab === "videos" ? "video" : "image"}
              itemLabelPlural={tab === "videos" ? "videos" : "images"}
              disabled={tab === "videos" ? videosLoading : imagesLoading}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
            />
          </div>

          <div className={styles.dashMedia}>
            {profileLoading ? (
              <p className={styles.p}>Loading profile…</p>
            ) : showFilteredEmpty ? (
              <div className={styles.libEmpty}>
                <p className={styles.p}>No featured work matches these filters.</p>
                <button type="button" className={styles.libClearAll} onClick={clearAllFilters}>
                  Clear filters
                </button>
              </div>
            ) : (
              <ProfilePublicWorkGrid
                items={publicItems}
                isLoading={tab === "videos" ? videosLoading : imagesLoading}
                error={tab === "videos" ? videosError : imagesError}
                emptyMessage={
                  <>
                    <p className={styles.p} style={{ margin: 0 }}>
                      This artist has not featured any work yet.
                    </p>
                    <p className={styles.profileEmptyHint}>
                      Nothing is on your profile until you mark it. Open the dashboard and turn on
                      On profile for the pieces you want visitors to see.
                    </p>
                    <Link
                      href="/artists/dashboard"
                      className={cx(styles.btn, styles.btnPrimary, styles.btnLg)}
                    >
                      Choose work on dashboard
                    </Link>
                  </>
                }
              />
            )}
          </div>
        </div>
      </section>
    </Shell>
  );
}
