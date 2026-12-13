"use client";

/**
 * Signed-in artist profile at /artists/profile (Dec 11 mockup rebuild).
 * Featured work only (show_on_profile). Click opens ProfileWorkVerificationModal.
 * Art form / location / separate one-line description are not on the profile model — omitted.
 */

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useProfile } from "@/contexts/ProfileContext";
import { useVideos } from "@/hooks/useVideos";
import { useImages, type ImageRecord } from "@/hooks/useImages";
import type { Video } from "@/components/video/VideoGrid";
import { publicImageProcessedVerificationUrl } from "@/lib/image-verification-url";
import styles from "../../ArtistProfile.module.css";
import { Shell, cx } from "../ui";
import { LibraryPagination, type LibraryPageSize } from "../LibraryPagination";
import {
  type ProfilePublicWorkItem,
} from "../ProfilePublicWorkGrid";
import { ProfileWorkVerificationModal } from "../ProfileWorkVerificationModal";
import { useOnProfileFeatured } from "../onProfileFeatured";
import { hasWatermarkedCopy } from "../dashLibraryUtils";
import { formatDurationSeconds } from "../dashMediaMeta";
import { SaivdSearchIcon } from "../Logo";

type ProfileTab = "videos" | "images" | "about";
type SortOption = "newest" | "oldest" | "title";

type SocialLink = {
  key: string;
  label: string;
  href: string;
  icon: "instagram" | "youtube" | "tiktok" | "globe";
};

type WorkTile = {
  id: string;
  kind: "video" | "image";
  title: string;
  thumbSrc: string | null;
  durationLabel: string | null;
  sortDate: string;
};

type VideoWithExtras = Video & {
  duration?: number | null;
};

function trimUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function firstNameFrom(displayName: string): string {
  return displayName.trim().split(/\s+/).filter(Boolean)[0] || displayName;
}

/**
 * First sentence of bio for short lede / pull quote.
 * Skips middle initials ("Andrew H. Walker…") so "H." is not treated as a sentence.
 */
function firstSentence(bio: string | null): string | null {
  if (!bio) return null;
  const cleaned = bio.replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  const endPunct = /[.!?](?=\s+|$)/g;
  let match: RegExpExecArray | null;
  while ((match = endPunct.exec(cleaned)) !== null) {
    const i = match.index;
    const prev = i > 0 ? cleaned[i - 1] : "";
    const beforePrev = i > 1 ? cleaned[i - 2] : " ";
    // Single-letter initial: " H." / "H." at start
    if (/[A-Za-z]/.test(prev) && !/[A-Za-z]/.test(beforePrev)) {
      continue;
    }
    const sentence = cleaned.slice(0, i + 1).trim();
    // Too short is usually an abbreviation; keep looking.
    if (sentence.length < 12) continue;
    return sentence.length > 280 ? `${sentence.slice(0, 277).trimEnd()}…` : sentence;
  }
  if (cleaned.length <= 160) return cleaned;
  return `${cleaned.slice(0, 157).trimEnd()}…`;
}

function restOfBio(bio: string, lead: string): string {
  const full = bio.replace(/\s+/g, " ").trim();
  if (full.startsWith(lead)) {
    return full.slice(lead.length).trim();
  }
  const idx = full.indexOf(lead);
  if (idx === 0) return full.slice(lead.length).trim();
  return full === lead ? "" : full;
}

/**
 * Display / search / sort title for a library item.
 * Today: file name without extension (extensions clutter UUID-heavy names).
 * Later: return a real title field here when it exists on the record.
 */
function getItemTitle(item: { filename: string; title?: string | null }): string {
  const fromField = item.title?.trim();
  if (fromField) return fromField;
  const trimmed = item.filename.trim();
  const lastDot = trimmed.lastIndexOf(".");
  if (lastDot > 0 && lastDot < trimmed.length - 1) {
    return trimmed.slice(0, lastDot);
  }
  return trimmed;
}

function titleSortKey(title: string): string {
  return title.trim().toLocaleLowerCase();
}

function StampIcon() {
  return (
    <svg viewBox="0 0 100 100" width="16" height="16" aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill="#C9EA6E" />
      <path
        d="M27 52l15 15 32-34"
        fill="none"
        stroke="#0F2E3F"
        strokeWidth="13"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Mockup "ID CHECKED" pill — preview only until a real vendor writes a profile flag. */
function IdCheckedPreviewPill() {
  const [open, setOpen] = useState(false);
  return (
    <span className={styles.idWrap}>
      <button
        type="button"
        className={styles.idPill}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        ID checked
        <span className={styles.idInfo} aria-hidden="true">
          i
        </span>
      </button>
      {open ? (
        <span className={styles.idPop} role="note">
          <span>This mark will mean the artist completed a one-time ID check.</span>
          <span className={styles.idPopRule} aria-hidden="true" />
          <span className={styles.idPopPreview}>Preview: ID checks aren&apos;t live yet.</span>
        </span>
      ) : null}
    </span>
  );
}

function PlayKindIcon() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
      <path d="M5 3v10l8.5-5z" fill="#FFFFFF" />
    </svg>
  );
}

function ImageKindIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <rect x="2" y="3" width="12" height="10" rx="1.5" fill="none" stroke="#fff" strokeWidth="1.5" />
      <path
        d="M3.5 11.5l3-3 2 2 1.5-1.5 2.5 2.5"
        fill="none"
        stroke="#fff"
        strokeWidth="1.3"
      />
    </svg>
  );
}

function PlatformIcon({ kind }: { kind: SocialLink["icon"] }) {
  if (kind === "instagram") {
    return (
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
        <rect x="2" y="2" width="12" height="12" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="8" cy="8" r="2.8" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="11.6" cy="4.4" r="0.9" fill="currentColor" />
      </svg>
    );
  }
  if (kind === "youtube") {
    return (
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
        <rect x="1" y="3.2" width="14" height="9.6" rx="3" fill="currentColor" />
        <path d="M6.6 5.7v4.6L10.6 8z" fill="#0f2e3f" />
      </svg>
    );
  }
  if (kind === "tiktok") {
    return (
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
        <path
          d="M8.6 1.5h2.2c.2 1.7 1.3 2.9 3 3.1v2.2c-1.1 0-2.1-.3-3-.9v4.4a3.6 3.6 0 1 1-3.6-3.6h.4v2.3h-.4a1.3 1.3 0 1 0 1.4 1.3V1.5z"
          fill="currentColor"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <ellipse cx="8" cy="8" rx="2.6" ry="6" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M2 8h12" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

function videoThumb(video: Video): string | null {
  return hasWatermarkedCopy(video)
    ? video.processed_thumbnail_url || video.preview_thumbnail_data || null
    : null;
}

function imageThumb(image: ImageRecord): string | null {
  return hasWatermarkedCopy(image) ? publicImageProcessedVerificationUrl(image.id) : null;
}

function toModalItem(tile: WorkTile): ProfilePublicWorkItem {
  return { id: tile.id, kind: tile.kind, thumbSrc: tile.thumbSrc };
}

export default function ProfileScreen() {
  const pathname = usePathname();
  const { profile, loading: profileLoading } = useProfile();
  const ownerId = profile?.id ?? null;
  const { isFeatured } = useOnProfileFeatured(ownerId);

  const [tab, setTab] = useState<ProfileTab>("videos");
  const [pageSize, setPageSize] = useState<LibraryPageSize>(20);
  const [videoPage, setVideoPage] = useState(1);
  const [imagePage, setImagePage] = useState(1);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortOption>("newest");
  const [activeWork, setActiveWork] = useState<ProfilePublicWorkItem | null>(null);
  const [previewNote, setPreviewNote] = useState(false);
  /** useVideos/useImages start with isLoading false before the first fetch; wait until both have loaded once. */
  const [sawVideosLoad, setSawVideosLoad] = useState(false);
  const [sawImagesLoad, setSawImagesLoad] = useState(false);
  const manualTab = useRef(false);

  const videoSortOrder = sort === "oldest" ? "asc" : "desc";

  const {
    videos,
    isLoading: videosLoading,
    error: videosError,
    pagination: videosPagination,
  } = useVideos({
    page: videoPage,
    limit: pageSize,
    sortBy: "upload_date",
    sortOrder: videoSortOrder,
    showOnProfile: true,
  });
  const {
    images,
    isLoading: imagesLoading,
    error: imagesError,
    pagination: imagesPagination,
  } = useImages({ page: imagePage, limit: pageSize, showOnProfile: true });

  const displayName = profile?.display_name?.trim() || profile?.email?.trim() || "Artist";
  const first = firstNameFrom(displayName);
  const avatarSrc = profile?.avatar_url || profile?.photo || null;
  const bio = profile?.bio?.trim() || null;
  const shortBio = firstSentence(bio);
  const aboutRest = bio && shortBio ? restOfBio(bio, shortBio) : "";
  const showAboutTab = Boolean(bio && shortBio && aboutRest.length > 0);
  const website = trimUrl(profile?.website_url);

  const socials = useMemo(() => {
    const links: SocialLink[] = [];
    const pairs: {
      key: string;
      label: string;
      href: string | null;
      icon: SocialLink["icon"];
    }[] = [
      { key: "instagram", label: "Instagram", href: trimUrl(profile?.instagram_url), icon: "instagram" },
      { key: "youtube", label: "YouTube", href: trimUrl(profile?.youtube_url), icon: "youtube" },
      { key: "tiktok", label: "TikTok", href: trimUrl(profile?.tiktok_url), icon: "tiktok" },
      { key: "x", label: "X", href: trimUrl(profile?.twitter_url), icon: "globe" },
      { key: "facebook", label: "Facebook", href: trimUrl(profile?.facebook_url), icon: "globe" },
    ];
    for (const pair of pairs) {
      if (pair.href) {
        links.push({ key: pair.key, label: pair.label, href: pair.href, icon: pair.icon });
      }
    }
    if (website) {
      links.push({ key: "website", label: "Website", href: website, icon: "globe" });
    }
    return links;
  }, [profile, website]);

  const videoTiles = useMemo((): WorkTile[] => {
    const featured = videos.filter((video) => isFeatured(video, "video"));
    const mapped = featured.map((video) => {
      const v = video as VideoWithExtras;
      return {
        id: video.id,
        kind: "video" as const,
        title: getItemTitle(video),
        thumbSrc: videoThumb(video),
        durationLabel: formatDurationSeconds(v.duration),
        sortDate: video.upload_date || "",
      };
    });
    if (sort === "title") {
      return [...mapped].sort((a, b) => titleSortKey(a.title).localeCompare(titleSortKey(b.title)));
    }
    return mapped;
  }, [videos, isFeatured, sort]);

  const imageTiles = useMemo((): WorkTile[] => {
    const featured = images.filter((image) => isFeatured(image, "image"));
    let mapped = featured.map((image) => ({
      id: image.id,
      kind: "image" as const,
      title: getItemTitle(image),
      thumbSrc: imageThumb(image),
      durationLabel: null,
      sortDate: image.created_at || "",
    }));
    if (sort === "title") {
      mapped = [...mapped].sort((a, b) => titleSortKey(a.title).localeCompare(titleSortKey(b.title)));
    } else if (sort === "oldest") {
      mapped = [...mapped].sort((a, b) => a.sortDate.localeCompare(b.sortDate));
    } else {
      mapped = [...mapped].sort((a, b) => b.sortDate.localeCompare(a.sortDate));
    }
    return mapped;
  }, [images, isFeatured, sort]);

  const videoTotal = videosPagination.total ?? 0;
  const imageTotal = imagesPagination.total ?? 0;

  /** Spec: Videos if items; Images if items; About if full bio longer than short. Empty → Videos shell. */
  const availableTabs = useMemo(() => {
    const next: ProfileTab[] = [];
    if (videoTotal > 0 || videosLoading || videosError) next.push("videos");
    if (imageTotal > 0 || imagesLoading || imagesError) next.push("images");
    if (showAboutTab) next.push("about");
    if (next.length === 0) next.push("videos");
    return next;
  }, [
    videoTotal,
    imageTotal,
    videosLoading,
    imagesLoading,
    videosError,
    imagesError,
    showAboutTab,
  ]);

  useEffect(() => {
    if (videosLoading) setSawVideosLoad(true);
  }, [videosLoading]);
  useEffect(() => {
    if (imagesLoading) setSawImagesLoad(true);
  }, [imagesLoading]);

  /** Nav Profile → /artists/profile should reopen the first listed tab, not a prior About visit. */
  useEffect(() => {
    if (pathname !== "/artists/profile" && pathname !== "/artists/profile/") return;
    manualTab.current = false;
  }, [pathname]);

  const mediaSettled =
    !profileLoading && !videosLoading && !imagesLoading && sawVideosLoad && sawImagesLoad;

  useEffect(() => {
    if (!mediaSettled) return;
    if (manualTab.current) {
      if (!availableTabs.includes(tab)) {
        setTab(availableTabs[0] ?? "videos");
      }
      return;
    }
    setTab(availableTabs[0] ?? "videos");
  }, [mediaSettled, availableTabs, tab]);

  useEffect(() => {
    const maxVideoPage = Math.max(1, videosPagination.totalPages || 1);
    if (videoPage > maxVideoPage) setVideoPage(maxVideoPage);
  }, [videoPage, videosPagination.totalPages]);
  useEffect(() => {
    const maxImagePage = Math.max(1, imagesPagination.totalPages || 1);
    if (imagePage > maxImagePage) setImagePage(maxImagePage);
  }, [imagePage, imagesPagination.totalPages]);

  const activeTiles = tab === "images" ? imageTiles : videoTiles;
  const filteredTiles = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    if (!q) return activeTiles;
    return activeTiles.filter((tile) => tile.title.toLocaleLowerCase().includes(q));
  }, [activeTiles, query]);

  const activeTotal = tab === "images" ? imageTotal : videoTotal;
  const showTools = tab !== "about";
  const activePage = tab === "images" ? imagePage : videoPage;
  const activeTotalPages =
    tab === "images" ? imagesPagination.totalPages : videosPagination.totalPages;
  const mediaLoading = tab === "images" ? imagesLoading : videosLoading;
  const mediaError = tab === "images" ? imagesError : videosError;

  const selectTab = (next: ProfileTab) => {
    manualTab.current = true;
    setTab(next);
    setQuery("");
  };

  const handlePageSizeChange = (next: LibraryPageSize) => {
    setPageSize(next);
    setVideoPage(1);
    setImagePage(1);
  };

  const handlePageChange = (next: number) => {
    if (tab === "images") setImagePage(next);
    else setVideoPage(next);
  };

  return (
    <Shell showMockBanner={false}>
      <div className={styles.page}>
        <header className={styles.head}>
          <div className={styles.container}>
            <div className={styles.headGrid}>
              {avatarSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarSrc} alt={displayName} className={styles.photo} />
              ) : (
                <span className={styles.photo} role="img" aria-label={displayName} />
              )}

              <div className={styles.text}>
                <div className={styles.nameRow}>
                  <h1 className={styles.name}>{displayName}</h1>
                  <IdCheckedPreviewPill />
                </div>
                {shortBio ? <p className={styles.bio}>{shortBio}</p> : null}
                <p className={styles.regLine}>
                  <StampIcon />
                  <span>{`Everything in ${first}'s library is registered with Saivd.`}</span>
                </p>
                <div className={styles.tabs} role="tablist" aria-label="Profile sections">
                  {availableTabs.map((key) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={tab === key}
                      className={cx(styles.tab, tab === key && styles.tabOn)}
                      onClick={() => selectTab(key)}
                    >
                      {key === "videos" ? "Videos" : key === "images" ? "Images" : "About"}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.actions}>
                <div className={styles.ownerActions}>
                  <div className={styles.actionRow}>
                    <button
                      type="button"
                      className={cx(styles.btn, styles.btnPrimary)}
                      onClick={() => setPreviewNote(true)}
                    >
                      Subscribe
                    </button>
                    <button
                      type="button"
                      className={cx(styles.btn, styles.btnGhost)}
                      onClick={() => setPreviewNote(true)}
                    >
                      Share profile
                    </button>
                  </div>
                  <div className={styles.actionRow}>
                    <span className={styles.actionSpacer} aria-hidden />
                    {/* Owner-only: /artists/profile is the signed-in artist view. */}
                    <Link href="/artists/profile/edit" className={cx(styles.btn, styles.btnGhost)}>
                      Edit profile
                    </Link>
                  </div>
                  {previewNote ? (
                    <p className={styles.previewNote} role="status">
                      Preview: not live yet
                    </p>
                  ) : null}
                </div>
                {socials.length > 0 ? (
                  <div className={styles.visitWrap}>
                    <span className={styles.visit}>{`Visit ${first} on`}</span>
                    <div className={styles.links}>
                      {socials.map((link) => (
                        <a
                          key={link.key}
                          href={link.href}
                          className={styles.iconBtn}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={link.label}
                          title={link.label}
                        >
                          <PlatformIcon kind={link.icon} />
                        </a>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </header>

        <section className={styles.section}>
          <div className={styles.container}>
            {tab === "about" && bio && shortBio ? (
              <div className={styles.about}>
                <p className={styles.eyebrow}>{`About ${first}`}</p>
                <p className={styles.quote}>{shortBio}</p>
                {aboutRest ? <p className={styles.lede}>{aboutRest}</p> : null}
                <p className={styles.note}>
                  {`In ${first}'s own words. Saivd doesn't check what's written here.`}
                </p>
              </div>
            ) : (
              <>
                {showTools ? (
                  <div className={styles.tools}>
                    <label className={styles.search}>
                      <span className={styles.visuallyHidden}>{`Search ${first}'s work`}</span>
                      <SaivdSearchIcon className={styles.searchIcon} size={18} />
                      <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={`Search ${first}'s work`}
                        autoComplete="off"
                      />
                    </label>
                    <label>
                      <span className={styles.visuallyHidden}>Sort</span>
                      <select
                        className={styles.select}
                        value={sort}
                        onChange={(e) => {
                          setSort(e.target.value as SortOption);
                          setVideoPage(1);
                          setImagePage(1);
                        }}
                        aria-label="Sort"
                      >
                        <option value="newest">Newest first</option>
                        <option value="oldest">Oldest first</option>
                        <option value="title">Title A to Z</option>
                      </select>
                    </label>
                  </div>
                ) : null}

                {activeTotalPages > 1 && tab !== "about" ? (
                  <LibraryPagination
                    page={activePage}
                    totalPages={activeTotalPages}
                    total={activeTotal}
                    pageSize={pageSize}
                    itemLabel={tab === "images" ? "image" : "video"}
                    itemLabelPlural={tab === "images" ? "images" : "videos"}
                    disabled={mediaLoading}
                    onPageChange={handlePageChange}
                    onPageSizeChange={handlePageSizeChange}
                  />
                ) : null}

                {profileLoading || mediaLoading ? (
                  <p className={styles.loading}>Loading…</p>
                ) : mediaError ? (
                  <p className={styles.empty}>{mediaError}</p>
                ) : filteredTiles.length === 0 ? (
                  <div className={styles.empty}>
                    {query.trim() ? (
                      <>
                        <span>Nothing matches.</span>
                        <button
                          type="button"
                          className={styles.textBtn}
                          onClick={() => setQuery("")}
                        >
                          Clear search
                        </button>
                      </>
                    ) : (
                      <span>
                        {tab === "images"
                          ? "No images registered yet."
                          : "No videos registered yet."}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className={styles.grid}>
                    {filteredTiles.map((tile) => (
                      <button
                        key={`${tile.kind}-${tile.id}`}
                        type="button"
                        className={styles.tile}
                        onClick={() => setActiveWork(toModalItem(tile))}
                        aria-label={
                          tile.kind === "video"
                            ? `Open verified video ${tile.title}`
                            : `Open verified image ${tile.title}`
                        }
                      >
                        <span className={styles.thumb}>
                          {tile.thumbSrc ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={tile.thumbSrc} alt="" />
                          ) : null}
                          <span className={styles.kind} aria-hidden="true">
                            {tile.kind === "video" ? <PlayKindIcon /> : <ImageKindIcon />}
                          </span>
                          {tile.durationLabel ? (
                            <span className={styles.dur}>{tile.durationLabel}</span>
                          ) : null}
                        </span>
                        <span className={styles.tileTitle}>{tile.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        <section className={styles.pitch}>
          <div className={styles.container}>
            <div className={styles.pitchInner}>
              <div>
                <p className={styles.pitchTitle}>Make work of your own?</p>
                <p className={styles.pitchBody}>
                  Bind it on Saivd before you post it. Your name and the date are bound to the
                  exact file.
                </p>
              </div>
              <Link href="/artists/register" className={styles.pitchLink}>
                Join as an artist →
              </Link>
            </div>
          </div>
        </section>
      </div>

      <ProfileWorkVerificationModal item={activeWork} onClose={() => setActiveWork(null)} />
    </Shell>
  );
}
