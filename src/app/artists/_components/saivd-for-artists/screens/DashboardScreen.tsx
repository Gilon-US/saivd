"use client";

// Artist dashboard: real videos and images (not mock inbox data).

import { useState, type CSSProperties } from "react";
import styles from "../pilot.module.css";
import { content } from "../content";
import { formatDate, formatTime } from "../helpers";
import { Shell, Eyebrow, cx } from "../ui";
import { useVideos } from "@/hooks/useVideos";
import { useVideoActions } from "@/hooks/useVideoActions";
import { useImages, type ImageRecord } from "@/hooks/useImages";
import { useImageDisplayPreferences } from "@/hooks/useImageDisplayPreferences";
import { useToast } from "@/hooks/useToast";
import type { Video } from "@/components/video/VideoGrid";
import { DeleteConfirmDialog } from "@/components/video/DeleteConfirmDialog";
import { VideoPlayer } from "@/components/video/VideoPlayer";
import {
  imageProcessedVerificationUrl,
  imageStandardizedPreviewUrl,
} from "@/lib/image-verification-url";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type MediaTab = "videos" | "images";

function videoThumbSrc(video: Video): string | null {
  if (video.preview_thumbnail_data) return video.preview_thumbnail_data;
  if (video.processed_thumbnail_url) return video.processed_thumbnail_url;
  if (video.original_thumbnail_url && !video.original_thumbnail_url.includes("placeholder-video-thumbnail")) {
    return video.original_thumbnail_url;
  }
  return null;
}

function videoStatusLabel(video: Video): string {
  if (video.normalization_status === "pending" || video.normalization_status === "normalizing") {
    return video.normalization_message || "Normalizing";
  }
  if (video.normalization_status === "failed") return "Normalize failed";
  switch (video.status) {
    case "processed":
      return "Ready";
    case "processing":
      return "Processing";
    case "failed":
      return "Failed";
    case "uploaded":
    default:
      return "Uploaded";
  }
}

function imageStatusLabel(image: ImageRecord): string {
  if (image.watermark_error) return "Watermark failed";
  switch (image.status) {
    case "processed":
      return "Ready";
    case "processing":
      return "Processing";
    case "failed":
      return "Failed";
    case "uploaded":
    default:
      return "Uploaded";
  }
}

function thumbButtonStyle(src: string | null, busy?: boolean): CSSProperties {
  if (src) {
    return {
      backgroundImage: `url(${src})`,
      backgroundSize: "cover",
      backgroundPosition: "center",
      border: "none",
      padding: 0,
      cursor: busy ? "wait" : "pointer",
    };
  }
  return { border: "none", cursor: busy ? "wait" : "pointer" };
}

export default function DashboardScreen() {
  const c = content.dashboard;
  const { toast } = useToast();
  const [tab, setTab] = useState<MediaTab>("videos");
  const { displayFilter, conversionRevision } = useImageDisplayPreferences();

  const { videos, isLoading: videosLoading, error: videosError, refresh, refreshSilently } = useVideos();
  const {
    images,
    isLoading: imagesLoading,
    error: imagesError,
    refresh: refreshImages,
    deleteImage,
  } = useImages();

  const {
    deleteDialog,
    videoPlayer,
    isOpeningVideo,
    handleVerificationComplete,
    handleVideoClick,
    handleClosePlayer,
    handleDeleteClick,
    handleDeleteCancel,
    handleDeleteConfirm,
  } = useVideoActions({
    videos,
    onRefresh: refresh,
    onSilentRefresh: refreshSilently,
  });

  const [deletingImageId, setDeletingImageId] = useState<string | null>(null);

  const handleImageDelete = async (image: ImageRecord) => {
    setDeletingImageId(image.id);
    try {
      await deleteImage(image.id);
      toast({ title: "Image deleted", variant: "success" });
      refreshImages();
    } catch (e) {
      toast({
        title: "Delete failed",
        description: e instanceof Error ? e.message : "Failed to delete image.",
        variant: "error",
      });
    } finally {
      setDeletingImageId(null);
    }
  };

  const loading = tab === "videos" ? videosLoading : imagesLoading;
  const error = tab === "videos" ? videosError : imagesError;

  return (
    <Shell active="dashboard">
      <section className={styles.section}>
        <div className={cx(styles.container, styles.stack)} style={{ gap: 32 }}>
          <div className={styles.dashHead}>
            <div className={styles.stack} style={{ gap: 14 }}>
              <Eyebrow>{c.eyebrow}</Eyebrow>
              <h1 className={styles.h1}>{c.title}</h1>
            </div>
            <a href="/artists/upload" className={cx(styles.btn, styles.btnPrimary, styles.btnLg)}>
              Upload
            </a>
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

          <div>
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

            {error ? (
              <p className={styles.p} style={{ padding: "24px 0" }}>
                {error}
              </p>
            ) : loading ? (
              <p className={styles.p} style={{ padding: "24px 0" }}>
                Loading…
              </p>
            ) : tab === "videos" ? (
              videos.length === 0 ? (
                <p className={styles.p} style={{ padding: "24px 0" }}>
                  {c.empty}
                </p>
              ) : (
                <ul className={styles.inbox}>
                  {videos.map((video) => {
                    const src = videoThumbSrc(video);
                    const opening = isOpeningVideo === video.id;
                    return (
                      <li key={video.id} className={styles.item}>
                        <button
                          type="button"
                          className={cx(styles.itemThumb, !src && styles.stripes)}
                          aria-label={`Play ${video.filename}`}
                          disabled={opening}
                          onClick={() => handleVideoClick(video)}
                          style={thumbButtonStyle(src, opening)}
                        />
                        <div className={styles.stack} style={{ gap: 4 }}>
                          <span className={styles.kind}>
                            <span className={styles.kindDot} />
                            {videoStatusLabel(video)}
                          </span>
                          <p className={styles.itemTitle}>{video.filename}</p>
                          <p className={styles.itemMeta}>
                            {formatDate(video.upload_date)} · {formatTime(video.upload_date)}{" "}
                            {content.dates.timeZoneLabel}
                          </p>
                        </div>
                        <div className={styles.itemAction}>
                          <div className={styles.row} style={{ gap: 8 }}>
                            <button
                              type="button"
                              className={cx(styles.btn, styles.btnGhost)}
                              disabled={opening}
                              onClick={() => handleVideoClick(video)}
                            >
                              {opening ? "Opening…" : "Play"}
                            </button>
                            <button
                              type="button"
                              className={cx(styles.btn, styles.btnGhost)}
                              onClick={() => handleDeleteClick(video)}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )
            ) : images.length === 0 ? (
              <p className={styles.p} style={{ padding: "24px 0" }}>
                {c.empty}
              </p>
            ) : (
              <ul className={styles.inbox}>
                {images.map((image) => {
                  // Same auth API <img> paths as ImageGrid: prefer watermarked /processed
                  // (what My Images actually shows), else standardized-preview for originals.
                  const previewUrl =
                    image.status === "processed" && image.processed_url
                      ? imageProcessedVerificationUrl(image.id)
                      : image.original_url
                        ? imageStandardizedPreviewUrl(image.id, conversionRevision)
                        : null;
                  const deleting = deletingImageId === image.id;
                  const imgStyle = displayFilter ? { filter: displayFilter } : undefined;
                  return (
                    <li key={image.id} className={styles.item}>
                      <span className={cx(styles.itemThumb, !previewUrl && styles.stripes)} aria-hidden="true">
                        {previewUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- same as ImageGrid
                          <img
                            src={previewUrl}
                            alt=""
                            className={styles.itemThumbImg}
                            loading="lazy"
                            style={imgStyle}
                          />
                        ) : null}
                      </span>
                      <div className={styles.stack} style={{ gap: 4 }}>
                        <span className={styles.kind}>
                          <span className={styles.kindDot} />
                          {imageStatusLabel(image)}
                        </span>
                        <p className={styles.itemTitle}>{image.filename}</p>
                        <p className={styles.itemMeta}>
                          {formatDate(image.created_at)} · {formatTime(image.created_at)}{" "}
                          {content.dates.timeZoneLabel}
                          {image.width && image.height ? ` · ${image.width}×${image.height}` : ""}
                        </p>
                      </div>
                      <div className={styles.itemAction}>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <button
                              type="button"
                              className={cx(styles.btn, styles.btnGhost)}
                              disabled={deleting}
                            >
                              {deleting ? "Deleting…" : "Delete"}
                            </button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete image?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will permanently delete{" "}
                                <span className="font-medium">{image.filename}</span> (original and
                                watermarked versions). This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                onClick={() => handleImageDelete(image)}
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>

      <DeleteConfirmDialog
        isOpen={deleteDialog.isOpen}
        onClose={handleDeleteCancel}
        onConfirm={handleDeleteConfirm}
        videoFilename={deleteDialog.video?.filename || ""}
        isDeleting={deleteDialog.isDeleting}
      />

      {videoPlayer.videoUrl && (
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
      )}
    </Shell>
  );
}
