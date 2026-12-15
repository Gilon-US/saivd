"use client";

// Artist dashboard: own media cards via shared hooks (useVideos / useVideoActions /
// useImages / useImageCardActions). Library header + client-side filter/sort.

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CheckSquareIcon, UploadIcon } from "lucide-react";
import styles from "../pilot.module.css";
import { content, fill } from "../content";
import { Shell, Eyebrow, cx } from "../ui";
import { BrokenOriginalPreviewFallback } from "../BrokenOriginalPreviewFallback";
import { DashboardImageGrid, DashboardVideoGrid } from "../DashboardMediaGrid";
import { LibraryToolbar } from "../LibraryToolbar";
import { useOnProfileFeatured } from "../onProfileFeatured";
import { UploadModal } from "@/components/video/UploadModal";
import { useVideos } from "@/hooks/useVideos";
import { useImages, type ImageRecord } from "@/hooks/useImages";
import { useToast } from "@/hooks/useToast";
import { useProfile } from "@/contexts/ProfileContext";
import type { MediaUploadResult } from "@/components/media/MediaUploader";
import type { ImageBatchUploadResult } from "@/hooks/useImageUpload";
import type { VideoBatchUploadResult } from "@/hooks/useVideoUpload";
import {
  formatBytes,
  formatContentType,
  formatDurationSeconds,
  formatUploadDate,
  joinDetailParts,
} from "../dashMediaMeta";
import {
  EMPTY_PANEL_FILTERS,
  collectFileTypeLabels,
  fileTypeLabel,
  filterLibraryItems,
  hasWatermarkedCopy,
  libraryFiltersActive,
  recordsHaveDuration,
  type PanelFilters,
  type SortOption,
} from "../dashLibraryUtils";
import {
  isLibraryNarrowViewport,
  readLibraryViewMode,
  writeLibraryViewMode,
  type LibraryViewMode,
} from "../libraryViewMode";
import {
  LIBRARY_DEFAULT_PAGE_SIZE,
  LibraryPagination,
} from "../LibraryPagination";

type MediaTab = "videos" | "images";

const PAGE_SIZE = LIBRARY_DEFAULT_PAGE_SIZE;
const IMAGE_WATERMARK_POLL_MS = 3000;
const IMAGE_WATERMARK_POLL_MAX_MS = 120_000;

/** Extra fields present on /api/videos payloads (select *) but not on the Video type. */
type VideoApiExtras = {
  filesize?: number | null;
  content_type?: string | null;
  duration?: number | null;
};

type VideoWithExtras = ReturnType<typeof useVideos>["videos"][number] & VideoApiExtras;

/**
 * Record-level "waiting for watermark": in-flight status with no processed copy yet.
 * Steady `uploaded` without a watermark is NOT waiting unless the id is session-tracked.
 */
function imageRecordWaiting(image: ImageRecord): boolean {
  if (hasWatermarkedCopy(image) || image.processed_url) return false;
  return image.status === "processing" || image.status === "pending";
}

function imageWaitingForWatermark(
  image: ImageRecord,
  sessionPendingIds: ReadonlySet<string>,
): boolean {
  if (hasWatermarkedCopy(image) || image.processed_url) return false;
  if (image.status === "failed") return false;
  if (imageRecordWaiting(image)) return true;
  // Upload or Create/Refresh watermark started this session; list may still show old status.
  return sessionPendingIds.has(image.id);
}

export default function DashboardScreen() {
  const c = content.dashboard;
  const { toast } = useToast();
  const { profile } = useProfile();
  const ownerId = profile?.id ?? null;
  const [tab, setTab] = useState<MediaTab>("videos");
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [panel, setPanel] = useState<PanelFilters>(EMPTY_PANEL_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sort, setSort] = useState<SortOption>("newest");
  const [viewMode, setViewMode] = useState<LibraryViewMode>("compact");
  const [isNarrow, setIsNarrow] = useState(false);
  const [videoPage, setVideoPage] = useState(1);
  const [imagePage, setImagePage] = useState(1);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  /** Image ids awaiting a watermark this session (upload or Create/Refresh watermark). */
  const [sessionWatermarkPendingIds, setSessionWatermarkPendingIds] = useState<Set<string>>(
    () => new Set(),
  );

  useEffect(() => {
    setViewMode(readLibraryViewMode());
    const mq = window.matchMedia("(max-width: 880px)");
    const apply = () => setIsNarrow(mq.matches || isLibraryNarrowViewport());
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  const setAndStoreViewMode = (mode: LibraryViewMode) => {
    if (isNarrow && mode === "full") return;
    setViewMode(mode);
    writeLibraryViewMode(mode);
  };

  /** Phones always use Compact; desktop keeps the saved preference. */
  const effectiveViewMode: LibraryViewMode = isNarrow ? "compact" : viewMode;

  const markImagesWatermarkPending = (ids: string[]) => {
    if (ids.length === 0) return;
    setSessionWatermarkPendingIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.add(id);
      return next;
    });
  };

  const displayName = profile?.display_name?.trim() || "";
  const eyebrowLabel = displayName ? `${displayName} Dashboard` : "Dashboard";

  const {
    videos,
    isLoading: videosLoading,
    error: videosError,
    refresh,
    refreshSilently,
    pagination: videosPagination,
  } = useVideos({
    page: videoPage,
    limit: PAGE_SIZE,
  });
  const {
    images,
    isLoading: imagesLoading,
    error: imagesError,
    refresh: refreshImages,
    refreshSilently: refreshImagesSilently,
    deleteImage,
    pagination: imagesPagination,
  } = useImages({
    page: imagePage,
    limit: PAGE_SIZE,
  });

  const refreshActiveSilently = () => {
    if (tab === "videos") void refreshSilently();
    else void refreshImagesSilently();
  };

  const { isFeatured, setFeatured, setFeaturedBulk } = useOnProfileFeatured(ownerId, {
    onAfterWrite: refreshActiveSilently,
  });

  // Vault totals from list API pagination (signed-in user), not the loaded page length.
  const videoCount = videosPagination.total;
  const imageCount = imagesPagination.total;
  const activePage = tab === "videos" ? videoPage : imagePage;
  const activeTotalPages =
    tab === "videos" ? videosPagination.totalPages : imagesPagination.totalPages;
  const activeVaultTotal = tab === "videos" ? videoCount : imageCount;

  // Keep page in range when totals shrink (delete, page-size change, empty last page).
  useEffect(() => {
    const maxVideoPage = Math.max(1, videosPagination.totalPages || 1);
    if (videoPage > maxVideoPage) setVideoPage(maxVideoPage);
  }, [videoPage, videosPagination.totalPages]);
  useEffect(() => {
    const maxImagePage = Math.max(1, imagesPagination.totalPages || 1);
    if (imagePage > maxImagePage) setImagePage(maxImagePage);
  }, [imagePage, imagesPagination.totalPages]);

  const handlePageChange = (next: number) => {
    if (tab === "videos") setVideoPage(next);
    else setImagePage(next);
  };

  const videosWithExtras = videos as VideoWithExtras[];
  const showLengthFilter = tab === "videos" && recordsHaveDuration(videosWithExtras);

  const videoTypeOptions = useMemo(
    () =>
      collectFileTypeLabels(
        videosWithExtras.map((v) => ({ filename: v.filename, content_type: v.content_type })),
      ),
    [videosWithExtras],
  );

  const imageTypeOptions = useMemo(
    () =>
      collectFileTypeLabels(
        images.map((img) => ({ filename: img.filename, content_type: img.content_type })),
      ),
    [images],
  );

  const fileTypeOptions = tab === "videos" ? videoTypeOptions : imageTypeOptions;

  const filtersOn = libraryFiltersActive({ query, panel, sort });

  // Client filter/sort on the loaded page; featured sort uses show_on_profile via isFeatured.
  const filteredVideos = useMemo(
    () =>
      filterLibraryItems(videosWithExtras, {
        query,
        panel: {
          ...panel,
          // Length only applies on Videos; ignore if group hidden.
          lengthBuckets: showLengthFilter ? panel.lengthBuckets : [],
        },
        sort,
        getDate: (v) => v.upload_date,
        getContentType: (v) => v.content_type,
        getBytes: (v) => v.filesize,
        getDurationSeconds: (v) => v.duration,
        getFeatured: (v) => isFeatured(v, "video"),
        getTitle: (v) => v.title,
      }),
    [videosWithExtras, query, panel, sort, showLengthFilter, isFeatured],
  );

  const filteredImages = useMemo(
    () =>
      filterLibraryItems(images, {
        query,
        panel: { ...panel, lengthBuckets: [] },
        sort,
        getDate: (img) => img.created_at,
        getContentType: (img) => img.content_type,
        getBytes: (img) => img.file_size,
        getFeatured: (img) => isFeatured(img, "image"),
        getTitle: (img) => img.title,
      }),
    [images, query, panel, sort, isFeatured],
  );

  const activeFiltered = tab === "videos" ? filteredVideos : filteredImages;
  const activeTotal = tab === "videos" ? videos.length : images.length;
  const activeKind = tab === "videos" ? "video" : "image";

  useEffect(() => {
    setSelectedIds(new Set());
  }, [tab, videoPage, imagePage]);

  const videoDetailsById = Object.fromEntries(
    videosWithExtras.map((video) => {
      const uploaded = formatUploadDate(video.upload_date);
      return [
        video.id,
        joinDetailParts([
          formatDurationSeconds(video.duration),
          formatBytes(video.filesize),
          formatContentType(video.content_type),
          uploaded ? `Uploaded ${uploaded}` : null,
        ]),
      ];
    }),
  );

  const videoCompactMetaById = Object.fromEntries(
    videosWithExtras.map((video) => [
      video.id,
      joinDetailParts([
        fileTypeLabel(video.content_type, video.filename),
        formatBytes(video.filesize),
        formatUploadDate(video.upload_date),
      ]),
    ]),
  );

  const imageDetailsById = Object.fromEntries(
    images.map((image) => {
      const uploaded = formatUploadDate(image.created_at);
      const dims = image.width && image.height ? `${image.width}×${image.height}` : null;
      return [
        image.id,
        joinDetailParts([
          dims,
          formatBytes(image.file_size),
          formatContentType(image.content_type),
          uploaded ? `Uploaded ${uploaded}` : null,
        ]),
      ];
    }),
  );

  const imageCompactMetaById = Object.fromEntries(
    images.map((image) => [
      image.id,
      joinDetailParts([
        fileTypeLabel(image.content_type, image.filename),
        formatBytes(image.file_size),
        formatUploadDate(image.created_at),
      ]),
    ]),
  );

  const anyImageWaiting = useMemo(
    () => images.some((image) => imageWaitingForWatermark(image, sessionWatermarkPendingIds)),
    [images, sessionWatermarkPendingIds],
  );
  const imagePollDeadlineRef = useRef<number | null>(null);

  // Drop session pending once the list shows a processed copy or a terminal failure.
  useEffect(() => {
    setSessionWatermarkPendingIds((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set(prev);
      let changed = false;
      for (const id of prev) {
        const image = images.find((row) => row.id === id);
        if (!image || hasWatermarkedCopy(image) || image.processed_url || image.status === "failed") {
          next.delete(id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [images]);

  // Silent list poll while any image is waiting for its watermark (max 2 minutes per wait spell).
  useEffect(() => {
    if (!anyImageWaiting) {
      imagePollDeadlineRef.current = null;
      return;
    }
    if (imagePollDeadlineRef.current == null) {
      imagePollDeadlineRef.current = Date.now() + IMAGE_WATERMARK_POLL_MAX_MS;
    }
    const deadline = imagePollDeadlineRef.current;
    const remaining = deadline - Date.now();
    if (remaining <= 0) return;

    const intervalId = window.setInterval(() => {
      if (Date.now() >= deadline) {
        window.clearInterval(intervalId);
        return;
      }
      refreshImagesSilently();
    }, IMAGE_WATERMARK_POLL_MS);
    const stopId = window.setTimeout(() => {
      window.clearInterval(intervalId);
      setSessionWatermarkPendingIds(new Set());
    }, remaining);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(stopId);
    };
  }, [anyImageWaiting, refreshImagesSilently]);

  // Refetch the active library tab when the browser tab regains focus.
  useEffect(() => {
    const refreshActiveTab = () => {
      if (tab === "videos") refreshSilently();
      else refreshImagesSilently();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") refreshActiveTab();
    };
    window.addEventListener("focus", refreshActiveTab);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", refreshActiveTab);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [tab, refreshSilently, refreshImagesSilently]);

  const openUpload = () => setIsUploadModalOpen(true);
  const closeUpload = () => setIsUploadModalOpen(false);

  const clearPanelFilters = () => setPanel(EMPTY_PANEL_FILTERS);

  const clearAllFilters = () => {
    setQuery("");
    setPanel(EMPTY_PANEL_FILTERS);
    setSort("newest");
    setFilterOpen(false);
  };

  const toggleSelectMode = () => {
    setSelectMode((on) => {
      if (on) setSelectedIds(new Set());
      return !on;
    });
  };

  const setItemSelected = (id: string, next: boolean) => {
    setSelectedIds((prev) => {
      const copy = new Set(prev);
      if (next) copy.add(id);
      else copy.delete(id);
      return copy;
    });
  };

  const selectVisible = () => {
    setSelectedIds(new Set(activeFiltered.map((item) => item.id)));
  };

  const clearSelection = () => setSelectedIds(new Set());

  const bulkSetFeatured = (featured: boolean) => {
    const ids = [...selectedIds];
    if (ids.length === 0) return;
    void setFeaturedBulk(activeKind, ids, featured).then(() => {
      toast({
        title: featured ? "Added to profile" : "Removed from profile",
        description: `${ids.length} ${ids.length === 1 ? "item" : "items"}`,
        variant: "success",
      });
      setSelectedIds(new Set());
    });
  };

  const handleUploadComplete = (result: MediaUploadResult) => {
    if (result.kind !== "video") return;
    setTab("videos");
    setVideoPage(1);
    setTimeout(() => refresh(), 1000);
  };

  const handleVideoBatchComplete = (result: VideoBatchUploadResult) => {
    if (result.succeeded.length === 0) return;
    setTab("videos");
    setVideoPage(1);
    setTimeout(() => refresh(), 1000);
  };

  const handleImageBatchComplete = (result: ImageBatchUploadResult) => {
    setTab("images");
    setImagePage(1);
    markImagesWatermarkPending(result.succeeded.map((row) => row.id));
    setTimeout(() => refreshImagesSilently(), 800);
  };

  const mediaKey = `${tab}-${activeFiltered.length}-${tab === "videos" ? videosLoading : imagesLoading}-${query}-${sort}-${JSON.stringify(panel)}`;

  const showFilteredEmpty =
    filtersOn && activeFiltered.length === 0 && !(tab === "videos" ? videosLoading : imagesLoading);

  return (
    <Shell active="dashboard" showMockBanner={false}>
      <section className={styles.section}>
        <div className={cx(styles.container, styles.stack, styles.libStack)}>
          <div className={styles.libHead}>
            <div className={styles.libHeadMain}>
              <Eyebrow>{eyebrowLabel}</Eyebrow>
              <h1 className={styles.h1}>{c.title}</h1>
            </div>
            <div className={styles.libHeadSide}>
              <div className={styles.libVaultBlock}>
                <p className={styles.libCounts} aria-live="polite">
                  <span className={styles.libVaultLabel}>
                    {displayName
                      ? `${displayName} ${c.vaultHoldsLabel}`
                      : c.vaultHoldsLabel}
                  </span>
                  <span className={styles.libVaultNums}>
                    {videosLoading || imagesLoading
                      ? "…"
                      : `${videoCount} ${
                          videoCount === 1 ? "Video" : "Videos"
                        } • ${imageCount} ${imageCount === 1 ? "Image" : "Images"}`}
                  </span>
                </p>
                <Link href="/artists/profile" className={styles.libVaultProfileLink}>
                  {c.viewProfile}
                </Link>
              </div>
              <Link
                href="/artists/upload"
                className={cx(styles.navUploadBtn, styles.libBindBtnDesktop)}
              >
                <UploadIcon className="h-4 w-4" aria-hidden="true" />
                {content.nav.startBinding}
              </Link>
            </div>
          </div>

          <LibraryToolbar
            searchId="library-search"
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
            viewMode={effectiveViewMode}
            onViewModeChange={setAndStoreViewMode}
            showViewToggle={!isNarrow}
            searchTrailing={
              <Link
                href="/artists/upload"
                className={cx(styles.navUploadBtn, styles.libBindBtnMobile)}
              >
                <UploadIcon className="h-4 w-4" aria-hidden="true" />
                {content.nav.startBinding}
              </Link>
            }
          />

          <div className={styles.libSelectPagerRow}>
            <div
              className={styles.libSelectCluster}
              role="group"
              aria-label="Profile featuring"
            >
              <button
                type="button"
                className={cx(styles.onProfileSelectBtn, selectMode && styles.onProfileSelectBtnOn)}
                aria-pressed={selectMode}
                onClick={toggleSelectMode}
              >
                <CheckSquareIcon className="h-4 w-4" aria-hidden="true" />
                {selectMode ? c.doneSelecting : c.select}
              </button>
              {selectMode ? (
                <div className={styles.onProfileBulk}>
                  <button type="button" className={styles.libClearAll} onClick={selectVisible}>
                    {c.selectThisPage}
                  </button>
                  <button
                    type="button"
                    className={styles.libClearAll}
                    onClick={clearSelection}
                    disabled={selectedIds.size === 0}
                  >
                    {c.clearSelection}
                  </button>
                  <button
                    type="button"
                    className={styles.onProfileBulkBtn}
                    disabled={selectedIds.size === 0}
                    onClick={() => bulkSetFeatured(true)}
                  >
                    {c.addToProfile}
                  </button>
                  <button
                    type="button"
                    className={styles.onProfileBulkBtn}
                    disabled={selectedIds.size === 0}
                    onClick={() => bulkSetFeatured(false)}
                  >
                    {c.removeFromProfile}
                  </button>
                  <span className={styles.onProfileBulkCount}>
                    {fill(c.selectedCount, { count: selectedIds.size })}
                  </span>
                </div>
              ) : null}
            </div>
            <LibraryPagination
              page={activePage}
              totalPages={activeTotalPages}
              total={activeVaultTotal}
              pageSize={PAGE_SIZE}
              itemLabel={tab === "videos" ? "video" : "image"}
              itemLabelPlural={tab === "videos" ? "videos" : "images"}
              disabled={tab === "videos" ? videosLoading : imagesLoading}
              onPageChange={handlePageChange}
            />
          </div>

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
          </div>

          <BrokenOriginalPreviewFallback watchKey={mediaKey}>
            <div className={styles.dashMedia}>
              {showFilteredEmpty ? (
                <div className={styles.libEmpty}>
                  <p className={styles.p}>No registered work matches.</p>
                  <button type="button" className={styles.libClearAll} onClick={clearAllFilters}>
                    Clear filters
                  </button>
                </div>
              ) : tab === "videos" ? (
                <DashboardVideoGrid
                  videos={filteredVideos}
                  isLoading={videosLoading}
                  error={videosError}
                  detailsById={videoDetailsById}
                  compactMetaById={videoCompactMetaById}
                  viewMode={effectiveViewMode}
                  onRefresh={refresh}
                  onSilentRefresh={refreshSilently}
                  onOpenUploadModal={openUpload}
                  isOnProfile={(id) => {
                    const row = videosWithExtras.find((v) => v.id === id);
                    return row ? isFeatured(row, "video") : false;
                  }}
                  onOnProfileChange={(id, next) => {
                    void setFeatured("video", id, next);
                  }}
                  selectMode={selectMode}
                  selectedIds={selectedIds}
                  onSelectedChange={setItemSelected}
                />
              ) : (
                <DashboardImageGrid
                  images={filteredImages}
                  isLoading={imagesLoading}
                  error={imagesError}
                  detailsById={imageDetailsById}
                  compactMetaById={imageCompactMetaById}
                  viewMode={effectiveViewMode}
                  onRefresh={refreshImages}
                  onWatermarkRequested={markImagesWatermarkPending}
                  watermarkPendingIds={sessionWatermarkPendingIds}
                  onOpenUploadModal={openUpload}
                  onDelete={async (id) => {
                    await deleteImage(id);
                    toast({ title: "Image deleted", variant: "success" });
                    void refreshImagesSilently();
                  }}
                  isOnProfile={(id) => {
                    const row = images.find((img) => img.id === id);
                    return row ? isFeatured(row, "image") : false;
                  }}
                  onOnProfileChange={(id, next) => {
                    void setFeatured("image", id, next);
                  }}
                  selectMode={selectMode}
                  selectedIds={selectedIds}
                  onSelectedChange={setItemSelected}
                />
              )}
            </div>
          </BrokenOriginalPreviewFallback>
        </div>
      </section>

      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={closeUpload}
        onUploadComplete={handleUploadComplete}
        onImageBatchComplete={handleImageBatchComplete}
        onVideoBatchComplete={handleVideoBatchComplete}
        existingVideos={videos}
      />
    </Shell>
  );
}
