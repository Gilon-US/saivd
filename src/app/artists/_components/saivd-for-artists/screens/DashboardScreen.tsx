"use client";

// Artist dashboard: real clips from useVideos / useVideoActions (not mock inbox data).

import styles from "../pilot.module.css";
import { content } from "../content";
import { formatDate, formatTime } from "../helpers";
import { Shell, Eyebrow, cx } from "../ui";
import { useVideos } from "@/hooks/useVideos";
import { useVideoActions } from "@/hooks/useVideoActions";
import type { Video } from "@/components/video/VideoGrid";
import { DeleteConfirmDialog } from "@/components/video/DeleteConfirmDialog";
import { VideoPlayer } from "@/components/video/VideoPlayer";

function thumbSrc(video: Video): string | null {
  if (video.preview_thumbnail_data) return video.preview_thumbnail_data;
  if (video.processed_thumbnail_url) return video.processed_thumbnail_url;
  if (video.original_thumbnail_url && !video.original_thumbnail_url.includes("placeholder-video-thumbnail")) {
    return video.original_thumbnail_url;
  }
  return null;
}

function statusLabel(video: Video): string {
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

export default function DashboardScreen() {
  const c = content.dashboard;
  const { videos, isLoading, error, refresh, refreshSilently } = useVideos();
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
              <span className={styles.statNum}>{isLoading ? "…" : videos.length}</span>
              <span className={cx(styles.small, styles.muted)}>{c.statClips}</span>
            </div>
          </div>

          <div>
            {error ? (
              <p className={styles.p} style={{ padding: "24px 0" }}>
                {error}
              </p>
            ) : isLoading ? (
              <p className={styles.p} style={{ padding: "24px 0" }}>
                Loading clips…
              </p>
            ) : videos.length === 0 ? (
              <p className={styles.p} style={{ padding: "24px 0" }}>
                {c.empty}
              </p>
            ) : (
              <ul className={styles.inbox}>
                {videos.map((video) => {
                  const src = thumbSrc(video);
                  const opening = isOpeningVideo === video.id;
                  return (
                    <li key={video.id} className={styles.item}>
                      <button
                        type="button"
                        className={cx(styles.itemThumb, !src && styles.stripes)}
                        aria-label={`Play ${video.filename}`}
                        disabled={opening}
                        onClick={() => handleVideoClick(video)}
                        style={
                          src
                            ? {
                                backgroundImage: `url(${src})`,
                                backgroundSize: "cover",
                                backgroundPosition: "center",
                                border: "none",
                                padding: 0,
                                cursor: opening ? "wait" : "pointer",
                              }
                            : { border: "none", cursor: opening ? "wait" : "pointer" }
                        }
                      />
                      <div className={styles.stack} style={{ gap: 4 }}>
                        <span className={styles.kind}>
                          <span className={styles.kindDot} />
                          {statusLabel(video)}
                        </span>
                        <p className={styles.itemTitle}>{video.filename}</p>
                        <p className={styles.itemMeta}>
                          {formatDate(video.upload_date)} · {formatTime(video.upload_date)} {content.dates.timeZoneLabel}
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
