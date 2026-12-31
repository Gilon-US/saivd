"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { VideoPlayer } from "@/components/video/VideoPlayer";
import { WatermarkStartNotification } from "@/components/video/WatermarkStartNotification";
import type { Video } from "@/components/video/VideoGrid";
import type { ImageRecord } from "@/hooks/useImages";
import { useImageDisplayPreferences } from "@/hooks/useImageDisplayPreferences";
import { useVideoActions } from "@/hooks/useVideoActions";
import { imageProcessedVerificationUrl, imageStandardizedPreviewUrl } from "@/lib/image-verification-url";
import { UploadIcon } from "lucide-react";
import styles from "./pilot.module.css";
import { mediaDisplayTitle } from "./mediaDisplayTitle";
import { DashboardImageCard, DashboardVideoCard } from "./DashboardMediaCard";
import { CompactCollapseButton, DashboardCompactRow } from "./DashboardCompactRow";
import { DashboardListRow } from "./DashboardListRow";
import { DashboardImageViewer } from "./DashboardImageViewer";
import { hasWatermarkedCopy } from "./dashLibraryUtils";
import { imageDashStatus, videoDashStatus } from "./dashMediaStatus";
import { imageSendLibraryGate, videoSendLibraryGate } from "./sendLibraryGate";
import { knownAspect, knownAspectFromDimensions } from "./dashThumbAspect";
import type { LibraryViewMode } from "./libraryViewMode";

function viewGridClass(viewMode: LibraryViewMode): string {
  if (viewMode === "list") return styles.dashRowList;
  if (viewMode === "compact") return styles.dashCompactGrid;
  return styles.dashCardGrid;
}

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
}: DashboardVideoGridProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const {
    watermarkStartNotification,
    setWatermarkStartNotification,
    videoPlayer,
    isOpeningVideo,
    handleVerificationComplete,
    handleVideoClick,
    handleClosePlayer,
    handleDownloadEnvelope,
    handleCreateWatermark,
    handleRetryNormalize,
    retryingNormalizeId,
  } = useVideoActions({
    videos,
    onRefresh,
    onSilentRefresh,
  });

  useEffect(() => {
    if (viewMode === "full" || viewMode === "list") setExpandedIds(new Set());
  }, [viewMode]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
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
        <p className={styles.p}>Bind your first video to get started.</p>
        <Button asChild>
          <Link href="/artists/upload">
            <UploadIcon className="mr-2 h-4 w-4" />
            Bind your first video
          </Link>
        </Button>
      </div>
    );
  }

  // List: dense rows. Compact: true-aspect wall (expand → card). Full: large gallery cards.
  return (
    <>
      <div className={viewGridClass(viewMode)}>
        {videos.map((video) => {
          if (viewMode === "list") {
            const wm = hasWatermarkedCopy(video);
            return (
              <DashboardListRow
                key={video.id}
                displayTitle={mediaDisplayTitle(video)}
                detailLine={detailsById[video.id] || ""}
                thumbSrc={videoThumbSrc(video)}
                thumbAlt={`${mediaDisplayTitle(video)} thumbnail`}
                thumbAspect={knownAspect(video.source_display_aspect)}
                status={videoDashStatus(video)}
                onOpen={() => void handleVideoClick(video, wm ? "watermarked" : "original")}
              />
            );
          }

          const expanded = viewMode === "full" || expandedIds.has(video.id);
          const showTile = viewMode === "compact" && !expanded;

          if (showTile) {
            return (
              <DashboardCompactRow
                key={video.id}
                filename={video.filename}
                displayTitle={mediaDisplayTitle(video)}
                mediaKind="video"
                mediaId={video.id}
                thumbSrc={videoThumbSrc(video)}
                thumbAlt={`${mediaDisplayTitle(video)} thumbnail`}
                thumbAspect={knownAspect(video.source_display_aspect)}
                expanded={false}
                status={videoDashStatus(video)}
                sendGate={videoSendLibraryGate(video)}
                onToggle={() => toggleExpanded(video.id)}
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
              onRetryPreparation={handleRetryNormalize}
              retryingPreparation={retryingNormalizeId === video.id}
              compactExpand={viewMode === "compact"}
              collapseControl={
                viewMode === "compact" ? (
                  <CompactCollapseButton onClick={() => toggleExpanded(video.id)} />
                ) : null
              }
            />
          );
        })}
      </div>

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
}: DashboardImageGridProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [listViewerImage, setListViewerImage] = useState<ImageRecord | null>(null);
  const { displayFilter, conversionRevision } = useImageDisplayPreferences();

  useEffect(() => {
    if (viewMode === "full" || viewMode === "list") setExpandedIds(new Set());
  }, [viewMode]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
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
        <p className={styles.p}>Bind your first image to get started.</p>
        <Button asChild>
          <Link href="/artists/upload">
            <UploadIcon className="mr-2 h-4 w-4" />
            Bind your first image
          </Link>
        </Button>
      </div>
    );
  }

  const imgStyle = displayFilter ? { filter: displayFilter } : undefined;

  // List: dense rows. Compact: true-aspect wall (expand → card). Full: large gallery cards.
  return (
    <>
      <div className={viewGridClass(viewMode)}>
        {images.map((image) => {
          const watermarked = hasWatermarkedCopy(image);
          const thumbSrc = watermarked
            ? imageProcessedVerificationUrl(image.id)
            : image.original_url
              ? imageStandardizedPreviewUrl(image.id, conversionRevision)
              : null;

          if (viewMode === "list") {
            return (
              <DashboardListRow
                key={image.id}
                displayTitle={mediaDisplayTitle(image)}
                detailLine={detailsById[image.id] || ""}
                thumbSrc={thumbSrc}
                thumbAlt={`${mediaDisplayTitle(image)} thumbnail`}
                thumbAspect={knownAspectFromDimensions(image.width, image.height)}
                status={imageDashStatus(image, watermarkPendingIds?.has(image.id) ?? false)}
                onOpen={() => {
                  if (watermarked) setListViewerImage(image);
                }}
              />
            );
          }

          const expanded = viewMode === "full" || expandedIds.has(image.id);
          const showTile = viewMode === "compact" && !expanded;

          if (showTile) {
            return (
              <DashboardCompactRow
                key={image.id}
                filename={image.filename}
                displayTitle={mediaDisplayTitle(image)}
                mediaKind="image"
                mediaId={image.id}
                thumbSrc={thumbSrc}
                thumbAlt={`${mediaDisplayTitle(image)} thumbnail`}
                thumbAspect={knownAspectFromDimensions(image.width, image.height)}
                imgFilter={imgStyle}
                expanded={false}
                status={imageDashStatus(image, watermarkPendingIds?.has(image.id) ?? false)}
                sendGate={imageSendLibraryGate(
                  image,
                  watermarkPendingIds?.has(image.id) ?? false,
                )}
                onToggle={() => toggleExpanded(image.id)}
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
              displayFilter={displayFilter}
              conversionRevision={conversionRevision}
              compactExpand={viewMode === "compact"}
              collapseControl={
                viewMode === "compact" ? (
                  <CompactCollapseButton onClick={() => toggleExpanded(image.id)} />
                ) : null
              }
            />
          );
        })}
      </div>

      {listViewerImage ? (
        <DashboardImageViewer
          image={listViewerImage}
          onClose={() => setListViewerImage(null)}
          displayFilter={displayFilter}
        />
      ) : null}
    </>
  );
}
