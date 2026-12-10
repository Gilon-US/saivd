"use client";

// Artist dashboard: own media cards via shared hooks (useVideos / useVideoActions /
// useImages / useImageCardActions). No VideoGrid/ImageGrid DOM relocation.

import { useState } from "react";
import styles from "../pilot.module.css";
import { content } from "../content";
import { Shell, Eyebrow, cx } from "../ui";
import { BrokenOriginalPreviewFallback } from "../BrokenOriginalPreviewFallback";
import { DashboardImageGrid, DashboardVideoGrid } from "../DashboardMediaGrid";
import { UploadModal } from "@/components/video/UploadModal";
import { useVideos } from "@/hooks/useVideos";
import { useImages } from "@/hooks/useImages";
import { useToast } from "@/hooks/useToast";
import { useProfile } from "@/contexts/ProfileContext";
import { RefreshCwIcon } from "lucide-react";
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

type MediaTab = "videos" | "images";

/** Extra fields present on /api/videos payloads (select *) but not on the Video type. */
type VideoApiExtras = {
  filesize?: number | null;
  content_type?: string | null;
  duration?: number | null;
};

export default function DashboardScreen() {
  const c = content.dashboard;
  const { toast } = useToast();
  const { profile } = useProfile();
  const [tab, setTab] = useState<MediaTab>("videos");
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const displayName = profile?.display_name?.trim() || "";
  const eyebrowLabel = displayName ? `${displayName} Dashboard` : "Dashboard";

  const { videos, isLoading: videosLoading, error: videosError, refresh, refreshSilently } = useVideos();
  const {
    images,
    isLoading: imagesLoading,
    error: imagesError,
    refresh: refreshImages,
    deleteImage,
  } = useImages();

  const videoDetailsById = Object.fromEntries(
    videos.map((video) => {
      const extras = video as typeof video & VideoApiExtras;
      const uploaded = formatUploadDate(video.upload_date);
      return [
        video.id,
        joinDetailParts([
          formatDurationSeconds(extras.duration),
          formatBytes(extras.filesize),
          formatContentType(extras.content_type),
          uploaded ? `Uploaded ${uploaded}` : null,
        ]),
      ];
    }),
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

  const openUpload = () => setIsUploadModalOpen(true);
  const closeUpload = () => setIsUploadModalOpen(false);

  const handleRefresh = () => {
    if (tab === "videos") refresh();
    else refreshImages();
  };

  const handleUploadComplete = (result: MediaUploadResult) => {
    if (result.kind !== "video") return;
    setTab("videos");
    setTimeout(() => refresh(), 1000);
  };

  const handleVideoBatchComplete = (result: VideoBatchUploadResult) => {
    if (result.succeeded.length === 0) return;
    setTab("videos");
    setTimeout(() => refresh(), 1000);
  };

  const handleImageBatchComplete = (_result: ImageBatchUploadResult) => {
    setTab("images");
    setTimeout(() => refreshImages(), 800);
  };

  const isRefreshing = tab === "videos" ? videosLoading : imagesLoading;
  const mediaKey = tab === "videos" ? `v-${videos.length}-${videosLoading}` : `i-${images.length}-${imagesLoading}`;

  return (
    <Shell active="dashboard" showMockBanner={false}>
      <section className={styles.section}>
        <div className={cx(styles.container, styles.stack)} style={{ gap: 32 }}>
          <div className={styles.dashHead}>
            <div className={styles.stack} style={{ gap: 14 }}>
              <Eyebrow>{eyebrowLabel}</Eyebrow>
              <h1 className={styles.h1}>{c.title}</h1>
            </div>
            <button
              type="button"
              className={styles.textButton}
              onClick={handleRefresh}
              disabled={isRefreshing}
            >
              <RefreshCwIcon className="h-4 w-4" aria-hidden="true" />
              Refresh
            </button>
          </div>

          <div className={styles.stats}>
            <div className={styles.stat}>
              <span className={styles.statNum}>{videosLoading ? "…" : videos.length}</span>
              <span className={cx(styles.small, styles.muted)}>{c.statClips}</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statNum}>{imagesLoading ? "…" : images.length}</span>
              <span className={cx(styles.small, styles.muted)}>Images</span>
            </div>
          </div>

          <div className={styles.tabs} role="tablist" aria-label="Media">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "videos"}
              className={cx(styles.tab, tab === "videos" && styles.tabOn)}
              onClick={() => setTab("videos")}
            >
              Videos
              <span className={styles.tabCount}>{videos.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "images"}
              className={cx(styles.tab, tab === "images" && styles.tabOn)}
              onClick={() => setTab("images")}
            >
              Images
              <span className={styles.tabCount}>{images.length}</span>
            </button>
          </div>

          <BrokenOriginalPreviewFallback watchKey={mediaKey}>
            <div className={styles.dashMedia}>
              {tab === "videos" ? (
                <DashboardVideoGrid
                  videos={videos}
                  isLoading={videosLoading}
                  error={videosError}
                  detailsById={videoDetailsById}
                  onRefresh={refresh}
                  onSilentRefresh={refreshSilently}
                  onOpenUploadModal={openUpload}
                />
              ) : (
                <DashboardImageGrid
                  images={images}
                  isLoading={imagesLoading}
                  error={imagesError}
                  detailsById={imageDetailsById}
                  onRefresh={refreshImages}
                  onOpenUploadModal={openUpload}
                  onDelete={async (id) => {
                    await deleteImage(id);
                    toast({ title: "Image deleted", variant: "success" });
                  }}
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
