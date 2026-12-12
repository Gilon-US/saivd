"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { DeleteConfirmDialog } from "@/components/video/DeleteConfirmDialog";
import { DeleteWatermarkedConfirmDialog } from "@/components/video/DeleteWatermarkedConfirmDialog";
import { VideoPlayer } from "@/components/video/VideoPlayer";
import { WatermarkStartNotification } from "@/components/video/WatermarkStartNotification";
import type { Video } from "@/components/video/VideoGrid";
import type { ImageRecord } from "@/hooks/useImages";
import { useImageWatermarkDelete } from "@/hooks/useImageActions";
import { useImageDisplayPreferences } from "@/hooks/useImageDisplayPreferences";
import { useVideoActions } from "@/hooks/useVideoActions";
import { useToast } from "@/hooks/useToast";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";
import { getPublicWatchUrl } from "@/lib/public-media-urls";
import { imageProcessedVerificationUrl, imageStandardizedPreviewUrl } from "@/lib/image-verification-url";
import { UploadIcon } from "lucide-react";
import styles from "./pilot.module.css";
import { DashboardImageCard, DashboardVideoCard } from "./DashboardMediaCard";
import { CompactCollapseButton, DashboardCompactRow } from "./DashboardCompactRow";
import { hasWatermarkedCopy } from "./dashLibraryUtils";
import { imageDashStatus, videoDashStatus } from "./dashMediaStatus";
import type { LibraryViewMode } from "./libraryViewMode";

/** Compact-row thumb: watermarked when present; otherwise original so the row is not blank. */
function videoThumbSrc(video: Video): string | null {
  if (hasWatermarkedCopy(video)) {
    return video.processed_thumbnail_url || video.preview_thumbnail_data || null;
  }
  return (
    video.preview_thumbnail_data ||
    (video.original_thumbnail_url && !video.original_thumbnail_url.includes("placeholder-video-thumbnail")
      ? video.original_thumbnail_url
      : null)
  );
}

export type DashboardMediaDetail = {
  id: string;
  detailLine: string;
};

type DashboardVideoGridProps = {
  videos: Video[];
  isLoading: boolean;
  error: string | null;
  detailsById: Record<string, string>;
  compactMetaById: Record<string, string>;
  viewMode: LibraryViewMode;
  onRefresh: () => void;
  onSilentRefresh: () => void;
  onOpenUploadModal: () => void;
  isOnProfile?: (id: string) => boolean;
  onOnProfileChange?: (id: string, next: boolean) => void;
  selectMode?: boolean;
  selectedIds?: ReadonlySet<string>;
  onSelectedChange?: (id: string, next: boolean) => void;
};

export function DashboardVideoGrid({
  videos,
  isLoading,
  error,
  detailsById,
  compactMetaById: _compactMetaById,
  viewMode,
  onRefresh,
  onSilentRefresh,
  onOpenUploadModal,
  isOnProfile,
  onOnProfileChange,
  selectMode = false,
  selectedIds,
  onSelectedChange,
}: DashboardVideoGridProps) {
  const { toast } = useToast();
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const {
    deleteDialog,
    deleteWatermarkedDialog,
    watermarkStartNotification,
    setWatermarkStartNotification,
    videoPlayer,
    isOpeningVideo,
    handleVerificationComplete,
    handleVideoClick,
    handleClosePlayer,
    handleDeleteWatermarkedClick,
    handleDeleteWatermarkedCancel,
    handleDeleteWatermarkedConfirm,
    handleDownloadEnvelope,
    handleCreateWatermark,
    handleDeleteClick,
    handleDeleteCancel,
    handleDeleteConfirm,
  } = useVideoActions({
    videos,
    onRefresh,
    onSilentRefresh,
  });

  useEffect(() => {
    if (viewMode === "full") setExpandedIds(new Set());
  }, [viewMode]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyLink = async (video: Video) => {
    if (!hasWatermarkedCopy(video)) return;
    const watchUrl = getPublicWatchUrl("video", video.id);
    try {
      await copyTextToClipboard(watchUrl);
      toast({ title: "Link copied", description: watchUrl, variant: "success" });
    } catch (err) {
      toast({
        title: "Couldn't copy link",
        description:
          err instanceof Error
            ? err.message
            : "Your browser blocked copying. Long-press to share manually.",
        variant: "error",
      });
    }
  };

  if (error) {
    return (
      <p className={styles.p} style={{ padding: "24px 0" }}>
        {error}{" "}
        <button type="button" className={styles.textButton} onClick={onRefresh}>
          Try again
        </button>
      </p>
    );
  }

  if (isLoading && videos.length === 0) {
    return <p className={styles.p} style={{ padding: "24px 0" }}>Loading videos…</p>;
  }

  if (videos.length === 0) {
    return (
      <div className={styles.dashEmpty}>
        <h2 className={styles.h2}>No videos yet</h2>
        <p className={styles.p}>Upload your first video to get started.</p>
        <Button onClick={onOpenUploadModal}>
          <UploadIcon className="mr-2 h-4 w-4" />
          Upload your first video
        </Button>
      </div>
    );
  }

  // Full: large gallery cards. Compact: dense wall; More/thumb expands one square card.
  return (
    <>
      <div className={viewMode === "compact" ? styles.dashCompactGrid : styles.dashCardGrid}>
        {videos.map((video) => {
          const watermarked = hasWatermarkedCopy(video);
          const expanded = viewMode === "full" || expandedIds.has(video.id);
          const showTile = viewMode === "compact" && !expanded;

          if (showTile) {
            return (
              <DashboardCompactRow
                key={video.id}
                filename={video.filename}
                thumbSrc={videoThumbSrc(video)}
                thumbAlt={`${video.filename} thumbnail`}
                expanded={false}
                copyEnabled={watermarked}
                status={videoDashStatus(video)}
                onToggle={() => toggleExpanded(video.id)}
                onCopyLink={() => void copyLink(video)}
                switchId={`on-profile-video-compact-${video.id}`}
                onProfile={isOnProfile?.(video.id) ?? false}
                onOnProfileChange={
                  onOnProfileChange
                    ? (next) => onOnProfileChange(video.id, next)
                    : undefined
                }
                selectMode={selectMode}
                selected={selectedIds?.has(video.id) ?? false}
                onSelectedChange={
                  onSelectedChange ? (next) => onSelectedChange(video.id, next) : undefined
                }
              />
            );
          }

          return (
            <DashboardVideoCard
              key={video.id}
              video={video}
              detailLine={detailsById[video.id] || ""}
              isOpening={isOpeningVideo === video.id}
              onPlay={handleVideoClick}
              onDownload={handleDownloadEnvelope}
              onCreateWatermark={handleCreateWatermark}
              onDeleteWatermarked={handleDeleteWatermarkedClick}
              onDelete={handleDeleteClick}
              compactExpand={viewMode === "compact"}
              collapseControl={
                viewMode === "compact" ? (
                  <CompactCollapseButton onClick={() => toggleExpanded(video.id)} />
                ) : null
              }
              onProfile={isOnProfile?.(video.id) ?? false}
              onOnProfileChange={
                onOnProfileChange ? (next) => onOnProfileChange(video.id, next) : undefined
              }
              selectMode={selectMode}
              selected={selectedIds?.has(video.id) ?? false}
              onSelectedChange={
                onSelectedChange ? (next) => onSelectedChange(video.id, next) : undefined
              }
            />
          );
        })}
      </div>

      <DeleteConfirmDialog
        isOpen={deleteDialog.isOpen}
        onClose={handleDeleteCancel}
        onConfirm={handleDeleteConfirm}
        videoFilename={deleteDialog.video?.filename || ""}
        isDeleting={deleteDialog.isDeleting}
      />

      <DeleteWatermarkedConfirmDialog
        isOpen={deleteWatermarkedDialog.isOpen}
        onClose={handleDeleteWatermarkedCancel}
        onConfirm={handleDeleteWatermarkedConfirm}
        assetKind="video"
        assetFilename={deleteWatermarkedDialog.video?.filename || ""}
        isDeleting={deleteWatermarkedDialog.isDeleting}
      />

      <WatermarkStartNotification
        isOpen={watermarkStartNotification.isOpen}
        onClose={() => setWatermarkStartNotification({ isOpen: false, videoFilename: "" })}
        videoFilename={watermarkStartNotification.videoFilename}
      />

      {videoPlayer.videoUrl ? (
        <VideoPlayer
          videoUrl={videoPlayer.videoUrl ?? ""}
          videoId={videoPlayer.videoId}
          onClose={handleClosePlayer}
          isOpen={videoPlayer.isOpen}
          enableFrameAnalysis={videoPlayer.enableFrameAnalysis}
          verificationStatus={videoPlayer.verificationStatus}
          verifiedUserId={videoPlayer.verifiedUserId}
          onVerificationComplete={handleVerificationComplete}
          displayAspectRatio={videoPlayer.displayAspectRatio}
        />
      ) : null}
    </>
  );
}

type DashboardImageGridProps = {
  images: ImageRecord[];
  isLoading: boolean;
  error: string | null;
  detailsById: Record<string, string>;
  compactMetaById: Record<string, string>;
  viewMode: LibraryViewMode;
  onRefresh: () => void;
  /** Mark image ids as waiting for a watermark started this session (artists-local). */
  onWatermarkRequested?: (ids: string[]) => void;
  /** Session-local preparing ids for status chips. */
  watermarkPendingIds?: ReadonlySet<string>;
  onOpenUploadModal: () => void;
  onDelete: (id: string) => Promise<void>;
  isOnProfile?: (id: string) => boolean;
  onOnProfileChange?: (id: string, next: boolean) => void;
  selectMode?: boolean;
  selectedIds?: ReadonlySet<string>;
  onSelectedChange?: (id: string, next: boolean) => void;
};

export function DashboardImageGrid({
  images,
  isLoading,
  error,
  detailsById,
  compactMetaById: _compactMetaById,
  viewMode,
  onRefresh,
  onWatermarkRequested,
  watermarkPendingIds,
  onOpenUploadModal,
  onDelete,
  isOnProfile,
  onOnProfileChange,
  selectMode = false,
  selectedIds,
  onSelectedChange,
}: DashboardImageGridProps) {
  const { toast } = useToast();
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const { displayFilter, conversionRevision } = useImageDisplayPreferences();
  const {
    deleteWatermarkedDialog,
    handleDeleteWatermarkedClick,
    handleDeleteWatermarkedCancel,
    handleDeleteWatermarkedConfirm,
  } = useImageWatermarkDelete(onRefresh);

  useEffect(() => {
    if (viewMode === "full") setExpandedIds(new Set());
  }, [viewMode]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyLink = async (image: ImageRecord) => {
    if (!hasWatermarkedCopy(image)) return;
    const watchUrl = getPublicWatchUrl("image", image.id);
    try {
      await copyTextToClipboard(watchUrl);
      toast({ title: "Link copied", description: watchUrl, variant: "success" });
    } catch (err) {
      toast({
        title: "Couldn't copy link",
        description:
          err instanceof Error
            ? err.message
            : "Your browser blocked copying. Long-press to share manually.",
        variant: "error",
      });
    }
  };

  if (error) {
    return (
      <p className={styles.p} style={{ padding: "24px 0" }}>
        {error}{" "}
        <button type="button" className={styles.textButton} onClick={onRefresh}>
          Try again
        </button>
      </p>
    );
  }

  if (isLoading && images.length === 0) {
    return <p className={styles.p} style={{ padding: "24px 0" }}>Loading images…</p>;
  }

  if (images.length === 0) {
    return (
      <div className={styles.dashEmpty}>
        <h2 className={styles.h2}>No images yet</h2>
        <p className={styles.p}>Upload your first image to get started.</p>
        <Button onClick={onOpenUploadModal}>
          <UploadIcon className="mr-2 h-4 w-4" />
          Upload an image
        </Button>
      </div>
    );
  }

  const imgStyle = displayFilter ? { filter: displayFilter } : undefined;

  // Full: large gallery cards. Compact: dense wall; More/thumb expands one square card.
  return (
    <>
      <div className={viewMode === "compact" ? styles.dashCompactGrid : styles.dashCardGrid}>
        {images.map((image) => {
          const watermarked = hasWatermarkedCopy(image);
          const expanded = viewMode === "full" || expandedIds.has(image.id);
          const showTile = viewMode === "compact" && !expanded;
          const thumbSrc = watermarked
            ? imageProcessedVerificationUrl(image.id)
            : image.original_url
              ? imageStandardizedPreviewUrl(image.id, conversionRevision)
              : null;

          if (showTile) {
            return (
              <DashboardCompactRow
                key={image.id}
                filename={image.filename}
                thumbSrc={thumbSrc}
                thumbAlt={`${image.filename} thumbnail`}
                imgFilter={imgStyle}
                expanded={false}
                copyEnabled={watermarked}
                status={imageDashStatus(image, watermarkPendingIds?.has(image.id) ?? false)}
                onToggle={() => toggleExpanded(image.id)}
                onCopyLink={() => void copyLink(image)}
                switchId={`on-profile-image-compact-${image.id}`}
                onProfile={isOnProfile?.(image.id) ?? false}
                onOnProfileChange={
                  onOnProfileChange
                    ? (next) => onOnProfileChange(image.id, next)
                    : undefined
                }
                selectMode={selectMode}
                selected={selectedIds?.has(image.id) ?? false}
                onSelectedChange={
                  onSelectedChange ? (next) => onSelectedChange(image.id, next) : undefined
                }
              />
            );
          }

          return (
            <DashboardImageCard
              key={image.id}
              image={image}
              detailLine={detailsById[image.id] || ""}
              onRefresh={onRefresh}
              onWatermarkRequested={
                onWatermarkRequested ? () => onWatermarkRequested([image.id]) : undefined
              }
              onDelete={onDelete}
              onDeleteWatermarked={handleDeleteWatermarkedClick}
              displayFilter={displayFilter}
              conversionRevision={conversionRevision}
              compactExpand={viewMode === "compact"}
              collapseControl={
                viewMode === "compact" ? (
                  <CompactCollapseButton onClick={() => toggleExpanded(image.id)} />
                ) : null
              }
              onProfile={isOnProfile?.(image.id) ?? false}
              onOnProfileChange={
                onOnProfileChange ? (next) => onOnProfileChange(image.id, next) : undefined
              }
              selectMode={selectMode}
              selected={selectedIds?.has(image.id) ?? false}
              onSelectedChange={
                onSelectedChange ? (next) => onSelectedChange(image.id, next) : undefined
              }
            />
          );
        })}
      </div>

      <DeleteWatermarkedConfirmDialog
        isOpen={deleteWatermarkedDialog.isOpen}
        onClose={handleDeleteWatermarkedCancel}
        onConfirm={handleDeleteWatermarkedConfirm}
        assetKind="image"
        assetFilename={deleteWatermarkedDialog.image?.filename ?? ""}
        isDeleting={deleteWatermarkedDialog.isDeleting}
      />
    </>
  );
}
