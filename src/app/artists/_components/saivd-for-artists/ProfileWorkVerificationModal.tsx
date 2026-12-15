"use client";

/**
 * Inline verification for profile Work tiles (owner, signed in).
 * Images: auth processed bytes in this dialog.
 * Videos: shared VideoPlayer via useVideoActions (same path as the dashboard).
 */

import { useEffect, useId, useRef } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { XIcon } from "lucide-react";
import { PublicImageView } from "@/components/public/PublicImageView";
import { VideoPlayer } from "@/components/video/VideoPlayer";
import { useVideos } from "@/hooks/useVideos";
import { useVideoActions } from "@/hooks/useVideoActions";
import { imageProcessedVerificationUrl } from "@/lib/image-verification-url";
import styles from "./pilot.module.css";
import type { ProfilePublicWorkItem } from "./ProfilePublicWorkGrid";

type ProfileWorkVerificationModalProps = {
  item: ProfilePublicWorkItem | null;
  onClose: () => void;
};

export function ProfileWorkVerificationModal({
  item,
  onClose,
}: ProfileWorkVerificationModalProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const startedVideoId = useRef<string | null>(null);
  const open = item !== null;
  const { videos, refresh, refreshSilently } = useVideos();
  const videoActions = useVideoActions({
    videos,
    onRefresh: refresh,
    onSilentRefresh: refreshSilently,
  });

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => {
      previouslyFocused?.focus?.();
    };
  }, [open, item?.id]);

  useEffect(() => {
    if (!item || item.kind !== "video") {
      startedVideoId.current = null;
      return;
    }
    if (startedVideoId.current === item.id) return;
    const video = videos.find((v) => v.id === item.id);
    if (!video) return;
    startedVideoId.current = item.id;
    void videoActions.handleVideoClick(video, "watermarked");
  }, [item, videos, videoActions]);

  useEffect(() => {
    if (open) return;
    startedVideoId.current = null;
    if (videoActions.videoPlayer.isOpen) {
      videoActions.handleClosePlayer();
    }
  }, [open, videoActions]);

  const dialogTitle =
    item?.kind === "image"
      ? "Registered image"
      : item?.kind === "video"
        ? "Registered video"
        : "Registered media";

  const showImageDialog = open && item?.kind === "image";

  return (
    <>
      <Dialog.Root
        open={showImageDialog}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className={styles.profileWorkPlayerOverlay} />
          <Dialog.Content
            className={styles.profileWorkPlayerContent}
            aria-labelledby={titleId}
            aria-describedby={undefined}
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              closeRef.current?.focus();
            }}
          >
            <Dialog.Title id={titleId} className={styles.visuallyHidden}>
              {dialogTitle}
            </Dialog.Title>
            <button
              ref={closeRef}
              type="button"
              className={styles.profileWorkPlayerClose}
              onClick={onClose}
              aria-label="Close"
            >
              <XIcon className="h-5 w-5" aria-hidden="true" />
              <span>Close</span>
            </button>

            {item?.kind === "image" ? (
              <div className={styles.profileWorkPlayerImage}>
                <PublicImageView
                  key={item.id}
                  imageId={item.id}
                  embed
                  result={{
                    ok: true,
                    viewUrl: imageProcessedVerificationUrl(item.id),
                  }}
                />
              </div>
            ) : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {item?.kind === "video" && videoActions.videoPlayer.videoUrl ? (
        <VideoPlayer
          videoUrl={videoActions.videoPlayer.videoUrl ?? ""}
          videoId={videoActions.videoPlayer.videoId}
          onClose={() => {
            videoActions.handleClosePlayer();
            onClose();
          }}
          isOpen={videoActions.videoPlayer.isOpen}
          enableFrameAnalysis={videoActions.videoPlayer.enableFrameAnalysis}
          verificationStatus={videoActions.videoPlayer.verificationStatus}
          verifiedUserId={videoActions.videoPlayer.verifiedUserId}
          onVerificationComplete={videoActions.handleVerificationComplete}
          displayAspectRatio={videoActions.videoPlayer.displayAspectRatio}
        />
      ) : null}
    </>
  );
}
