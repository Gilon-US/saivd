"use client";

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
import { UploadIcon } from "lucide-react";
import styles from "./pilot.module.css";
import { DashboardImageCard, DashboardVideoCard } from "./DashboardMediaCard";

export type DashboardMediaDetail = {
  id: string;
  detailLine: string;
};

type DashboardVideoGridProps = {
  videos: Video[];
  isLoading: boolean;
  error: string | null;
  detailsById: Record<string, string>;
  onRefresh: () => void;
  onSilentRefresh: () => void;
  onOpenUploadModal: () => void;
};

export function DashboardVideoGrid({
  videos,
  isLoading,
  error,
  detailsById,
  onRefresh,
  onSilentRefresh,
  onOpenUploadModal,
}: DashboardVideoGridProps) {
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

  return (
    <>
      <div className={styles.dashCardGrid}>
        {videos.map((video) => (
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
          />
        ))}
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
  onRefresh: () => void;
  onOpenUploadModal: () => void;
  onDelete: (id: string) => Promise<void>;
};

export function DashboardImageGrid({
  images,
  isLoading,
  error,
  detailsById,
  onRefresh,
  onOpenUploadModal,
  onDelete,
}: DashboardImageGridProps) {
  const { displayFilter, conversionRevision } = useImageDisplayPreferences();
  const {
    deleteWatermarkedDialog,
    handleDeleteWatermarkedClick,
    handleDeleteWatermarkedCancel,
    handleDeleteWatermarkedConfirm,
  } = useImageWatermarkDelete(onRefresh);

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

  return (
    <>
      <div className={styles.dashCardGrid}>
        {images.map((image) => (
          <DashboardImageCard
            key={image.id}
            image={image}
            detailLine={detailsById[image.id] || ""}
            onRefresh={onRefresh}
            onDelete={onDelete}
            onDeleteWatermarked={handleDeleteWatermarkedClick}
            displayFilter={displayFilter}
            conversionRevision={conversionRevision}
          />
        ))}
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
