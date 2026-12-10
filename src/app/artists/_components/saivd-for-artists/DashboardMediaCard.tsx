"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import styles from "./pilot.module.css";
import { MediaSharePanel } from "./MediaSharePanel";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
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
import type { Video } from "@/components/video/VideoGrid";
import type { ImageRecord } from "@/hooks/useImages";
import { useImageCardActions } from "@/hooks/useImageActions";
import {
  imageProcessedVerificationUrl,
  imageStandardizedPreviewUrl,
} from "@/lib/image-verification-url";
import { TrashIcon } from "lucide-react";

function useMatchShareHeight(enabled: boolean) {
  const thumbRef = useRef<HTMLButtonElement>(null);
  const [shareHeight, setShareHeight] = useState<number | null>(null);
  const [shareTaller, setShareTaller] = useState(false);
  const [shareOverflowPx, setShareOverflowPx] = useState(0);
  const shareInnerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!enabled) return;
    const thumb = thumbRef.current;
    if (!thumb) return;

    const measure = () => {
      const thumbH = thumb.getBoundingClientRect().height;
      if (thumbH < 8) return;
      const contentH = shareInnerRef.current?.scrollHeight ?? 0;
      const overflow = Math.round(contentH - thumbH);
      if (overflow > 2) {
        setShareTaller(true);
        setShareOverflowPx(overflow);
        setShareHeight(null);
        return;
      }
      setShareTaller(false);
      setShareOverflowPx(0);
      setShareHeight(Math.round(thumbH));
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(thumb);
    if (shareInnerRef.current) ro.observe(shareInnerRef.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [enabled]);

  return { thumbRef, shareInnerRef, shareHeight, shareTaller, shareOverflowPx };
}

function CardHead({
  filename,
  detailLine,
  deleteControl,
}: {
  filename: string;
  detailLine: string;
  deleteControl: ReactNode;
}) {
  return (
    <div className={styles.dashCardHead}>
      <div className={styles.dashCardHeadText}>
        <h3 className={styles.dashCardTitle} title={filename}>
          {filename}
        </h3>
        {detailLine ? <p className={styles.dashFileDetails}>{detailLine}</p> : null}
      </div>
      {deleteControl}
    </div>
  );
}

function OutlineButton({
  children,
  onClick,
  disabled,
  danger,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      className={danger ? `${styles.dashThumbActionBtn} ${styles.dashThumbActionDanger}` : styles.dashThumbActionBtn}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export type DashboardVideoCardProps = {
  video: Video;
  detailLine: string;
  isOpening: boolean;
  onPlay: (video: Video, variant: "original" | "watermarked") => void;
  onDownload: (video: Video, variant: "upload" | "watermarked") => void;
  onCreateWatermark: (video: Video) => void;
  onDeleteWatermarked: (video: Video) => void;
  onDelete: (video: Video) => void;
};

export function DashboardVideoCard({
  video,
  detailLine,
  isOpening,
  onPlay,
  onDownload,
  onCreateWatermark,
  onDeleteWatermarked,
  onDelete,
}: DashboardVideoCardProps) {
  const hasWatermarked = video.status === "processed" && Boolean(video.processed_url);
  const normalizing =
    video.normalization_status === "pending" || video.normalization_status === "normalizing";
  const { thumbRef, shareInnerRef, shareHeight, shareTaller, shareOverflowPx } =
    useMatchShareHeight(true);

  const originalSrc =
    video.preview_thumbnail_data ||
    (video.original_thumbnail_url && !video.original_thumbnail_url.includes("placeholder-video-thumbnail")
      ? video.original_thumbnail_url
      : null);

  const watermarkedSrc =
    video.processed_thumbnail_url ||
    video.preview_thumbnail_data ||
    (video.original_thumbnail_url && !video.original_thumbnail_url.includes("placeholder-video-thumbnail")
      ? video.original_thumbnail_url
      : null);

  const originalStatus =
    video.normalization_status === "failed"
      ? "Normalize failed"
      : video.normalization_status === "pending" || video.normalization_status === "normalizing"
        ? video.normalization_message || "Normalizing"
        : video.normalization_status === "completed" || video.normalized_url
          ? "Ready"
          : "Uploaded";

  return (
    <article className={styles.dashCard}>
      <CardHead
        filename={video.filename}
        detailLine={detailLine}
        deleteControl={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={styles.dashCardDelete}
            onClick={() => onDelete(video)}
            aria-label={`Delete ${video.filename}`}
            title={`Delete ${video.filename}`}
          >
            <TrashIcon className="h-4 w-4" />
          </Button>
        }
      />

      <div className={styles.dashLabelRow}>
        <div className={styles.dashLabelCell}>
          <h4 className={styles.dashAlignedHeading}>Watermarked</h4>
        </div>
        <div className={styles.dashLabelCell}>
          <h4 className={styles.dashAlignedHeading}>Share</h4>
        </div>
      </div>

      <div className={styles.dashMediaRow}>
        <div className={styles.dashWmCol}>
          <button
            type="button"
            ref={thumbRef}
            className={styles.dashWmThumb}
            onClick={() => onPlay(video, "watermarked")}
            disabled={!hasWatermarked || isOpening}
            aria-label={`Play watermarked ${video.filename}`}
          >
            {isOpening ? (
              <span className={styles.dashThumbBusy}>
                <LoadingSpinner size="sm" />
              </span>
            ) : null}
            {hasWatermarked && watermarkedSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={watermarkedSrc} alt="" className={styles.dashThumbImg} />
            ) : (
              <span className={styles.dashThumbEmpty}>
                {normalizing ? "Preparing…" : "No watermarked copy yet"}
              </span>
            )}
          </button>
          <div className={styles.dashThumbActions}>
            {hasWatermarked ? (
              <>
                <OutlineButton onClick={() => onDownload(video, "watermarked")}>Download .saivd</OutlineButton>
                <OutlineButton onClick={() => onCreateWatermark(video)} disabled={normalizing}>
                  Refresh watermark
                </OutlineButton>
                <OutlineButton onClick={() => onDeleteWatermarked(video)} danger>
                  Delete
                </OutlineButton>
              </>
            ) : (
              <OutlineButton onClick={() => onCreateWatermark(video)} disabled={normalizing || !video.original_url}>
                Create watermark
              </OutlineButton>
            )}
          </div>
        </div>

        <div
          className={styles.dashShareHost}
          style={shareHeight && !shareTaller ? { height: shareHeight } : undefined}
          data-share-taller={shareTaller ? "1" : "0"}
          data-share-overflow-px={shareOverflowPx || undefined}
        >
          <div ref={shareInnerRef} className={styles.dashShareHostInner}>
            <MediaSharePanel
              mediaKind="video"
              mediaId={video.id}
              filename={video.filename}
              publicLinksEnabled={hasWatermarked}
            />
          </div>
        </div>
      </div>

      <div className={styles.dashOriginalRow}>
        <button
          type="button"
          className={styles.dashOriginalThumb}
          onClick={() => onPlay(video, "original")}
          disabled={isOpening || !video.original_url}
          aria-label={`Play original ${video.filename}`}
        >
          {originalSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={originalSrc} alt={`${video.filename} — Original`} className={styles.dashThumbImg} />
          ) : (
            <span className={styles.dashThumbEmpty}>No preview</span>
          )}
        </button>
        <div className={styles.dashOriginalMeta}>
          <div className={styles.dashOriginalLabelRow}>
            <h4 className={styles.dashAlignedHeading}>Original</h4>
            <span className={styles.dashStatus}>{originalStatus}</span>
          </div>
          {video.original_url ? (
            <OutlineButton onClick={() => onDownload(video, "upload")}>Download .saivd</OutlineButton>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export type DashboardImageCardProps = {
  image: ImageRecord;
  detailLine: string;
  onRefresh: () => void;
  onDelete: (id: string) => Promise<void>;
  onDeleteWatermarked: (image: ImageRecord) => void;
  displayFilter?: string;
  conversionRevision?: string;
};

export function DashboardImageCard({
  image,
  detailLine,
  onRefresh,
  onDelete,
  onDeleteWatermarked,
  displayFilter,
  conversionRevision,
}: DashboardImageCardProps) {
  const {
    deleting,
    isWatermarking,
    isProcessing,
    handleCreateWatermark,
    handleDownloadEnvelope,
    handleDelete,
  } = useImageCardActions(image, onDelete, onRefresh);

  const hasWatermarked = image.status === "processed" && Boolean(image.processed_url) && !isWatermarking;
  const { thumbRef, shareInnerRef, shareHeight, shareTaller, shareOverflowPx } =
    useMatchShareHeight(true);
  const [lightbox, setLightbox] = useState<"original" | "watermarked" | null>(null);

  const imgStyle: CSSProperties | undefined = displayFilter ? { filter: displayFilter } : undefined;
  const originalPreview = imageStandardizedPreviewUrl(image.id, conversionRevision);
  const watermarkedPreview = imageProcessedVerificationUrl(image.id);

  const originalStatus = image.original_url ? "Ready" : "Missing";
  const watermarkedStatus = hasWatermarked
    ? "Ready"
    : isProcessing
      ? "Processing…"
      : image.status === "failed"
        ? "Failed"
        : null;

  return (
    <article className={styles.dashCard}>
      <CardHead
        filename={image.filename}
        detailLine={detailLine}
        deleteControl={
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={styles.dashCardDelete}
                disabled={deleting}
                aria-label={`Delete ${image.filename}`}
                title={`Delete ${image.filename}`}
              >
                {deleting ? <LoadingSpinner size="sm" /> : <TrashIcon className="h-4 w-4" />}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete image?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete <span className="font-medium">{image.filename}</span> (original and
                  watermarked versions). This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => void handleDelete()}
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        }
      />

      <div className={styles.dashLabelRow}>
        <div className={styles.dashLabelCell}>
          <h4 className={styles.dashAlignedHeading}>Watermarked</h4>
          {watermarkedStatus ? <span className={styles.dashStatus}>{watermarkedStatus}</span> : null}
        </div>
        <div className={styles.dashLabelCell}>
          <h4 className={styles.dashAlignedHeading}>Share</h4>
        </div>
      </div>

      <div className={styles.dashMediaRow}>
        <div className={styles.dashWmCol}>
          <button
            type="button"
            ref={thumbRef}
            className={`${styles.dashWmThumb} ${styles.dashWmThumbSquare}`}
            onClick={() => hasWatermarked && setLightbox("watermarked")}
            disabled={!hasWatermarked}
            aria-label={`View watermarked ${image.filename}`}
          >
            {hasWatermarked ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={watermarkedPreview}
                alt=""
                className={styles.dashThumbImg}
                style={imgStyle}
              />
            ) : (
              <span className={styles.dashThumbEmpty}>
                {isProcessing ? "Watermarking…" : "No watermarked copy yet"}
              </span>
            )}
          </button>
          <div className={styles.dashThumbActions}>
            {hasWatermarked ? (
              <>
                <OutlineButton onClick={() => void handleDownloadEnvelope("watermarked")}>
                  Download .saivd
                </OutlineButton>
                <OutlineButton onClick={() => void handleCreateWatermark()} disabled={isProcessing}>
                  Refresh watermark
                </OutlineButton>
                <OutlineButton onClick={() => onDeleteWatermarked(image)} danger>
                  Delete
                </OutlineButton>
              </>
            ) : (
              <OutlineButton
                onClick={() => void handleCreateWatermark()}
                disabled={isProcessing || !image.original_url}
              >
                {isWatermarking ? "Creating…" : "Create watermark"}
              </OutlineButton>
            )}
          </div>
        </div>

        <div
          className={styles.dashShareHost}
          style={shareHeight && !shareTaller ? { height: shareHeight } : undefined}
          data-share-taller={shareTaller ? "1" : "0"}
          data-share-overflow-px={shareOverflowPx || undefined}
        >
          <div ref={shareInnerRef} className={styles.dashShareHostInner}>
            <MediaSharePanel
              mediaKind="image"
              mediaId={image.id}
              filename={image.filename}
              publicLinksEnabled={hasWatermarked}
            />
          </div>
        </div>
      </div>

      <div className={styles.dashOriginalRow}>
        <button
          type="button"
          className={`${styles.dashOriginalThumb} ${styles.dashOriginalThumbSquare}`}
          onClick={() => image.original_url && setLightbox("original")}
          disabled={!image.original_url}
          aria-label={`View original ${image.filename}`}
        >
          {image.original_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={originalPreview}
              alt={`${image.filename} — Original`}
              className={styles.dashThumbImg}
              style={imgStyle}
            />
          ) : (
            <span className={styles.dashThumbEmpty}>No preview</span>
          )}
        </button>
        <div className={styles.dashOriginalMeta}>
          <div className={styles.dashOriginalLabelRow}>
            <h4 className={styles.dashAlignedHeading}>Original</h4>
            <span className={styles.dashStatus}>{originalStatus}</span>
          </div>
          {image.original_url ? (
            <OutlineButton onClick={() => void handleDownloadEnvelope("upload")}>Download .saivd</OutlineButton>
          ) : null}
        </div>
      </div>

      {lightbox ? (
        <div
          className={styles.dashLightbox}
          role="dialog"
          aria-modal="true"
          aria-label={lightbox === "original" ? "Original preview" : "Watermarked preview"}
          onClick={() => setLightbox(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightbox === "original" ? originalPreview : watermarkedPreview}
            alt=""
            className={styles.dashLightboxImg}
            style={imgStyle}
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : null}
    </article>
  );
}
