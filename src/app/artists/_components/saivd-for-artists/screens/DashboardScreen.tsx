"use client";

// Artist dashboard: real videos and images via the same VideoGrid / ImageGrid cards
// as /artists/videos and /artists/images (Original + Watermarked side by side).

import { useState } from "react";
import styles from "../pilot.module.css";
import { content } from "../content";
import { Shell, Eyebrow, cx } from "../ui";
import { BrokenOriginalPreviewFallback } from "../BrokenOriginalPreviewFallback";
import { Button } from "@/components/ui/button";
import { VideoGrid } from "@/components/video/VideoGrid";
import { ImageGrid } from "@/components/image/ImageGrid";
import { UploadModal } from "@/components/video/UploadModal";
import { useVideos } from "@/hooks/useVideos";
import { useImages } from "@/hooks/useImages";
import { useToast } from "@/hooks/useToast";
import { RefreshCwIcon, UploadIcon } from "lucide-react";
import type { MediaUploadResult } from "@/components/media/MediaUploader";
import type { ImageBatchUploadResult } from "@/hooks/useImageUpload";
import type { VideoBatchUploadResult } from "@/hooks/useVideoUpload";

type MediaTab = "videos" | "images";

export default function DashboardScreen() {
  const c = content.dashboard;
  const { toast } = useToast();
  const [tab, setTab] = useState<MediaTab>("videos");
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  const { videos, isLoading: videosLoading, error: videosError, refresh, refreshSilently } = useVideos();
  const {
    images,
    isLoading: imagesLoading,
    error: imagesError,
    refresh: refreshImages,
    deleteImage,
  } = useImages();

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
              <Eyebrow>{c.eyebrow}</Eyebrow>
              <h1 className={styles.h1}>{c.title}</h1>
            </div>
            <div className={styles.row} style={{ gap: 8 }}>
              <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isRefreshing}>
                <RefreshCwIcon className="h-4 w-4 mr-2" />
                Refresh
              </Button>
              <Button size="sm" onClick={openUpload}>
                <UploadIcon className="h-4 w-4 mr-2" />
                Upload
              </Button>
            </div>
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
            {tab === "videos" ? (
              <VideoGrid
                videos={videos}
                isLoading={videosLoading}
                error={videosError}
                onRefresh={refresh}
                onSilentRefresh={refreshSilently}
                onOpenUploadModal={openUpload}
              />
            ) : (
              <ImageGrid
                images={images}
                isLoading={imagesLoading}
                error={imagesError}
                onRefresh={refreshImages}
                onOpenUploadModal={openUpload}
                onDelete={async (id) => {
                  await deleteImage(id);
                  toast({ title: "Image deleted", variant: "success" });
                }}
              />
            )}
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
