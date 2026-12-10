"use client";

import { useId, useState, type CSSProperties, type ReactNode, type SyntheticEvent } from "react";
import styles from "./pilot.module.css";
import { MediaSharePanel } from "./MediaSharePanel";
import { DashboardImageViewer } from "./DashboardImageViewer";
import { OriginalSlotThumb } from "./OriginalSlotThumb";
import { formatDurationSeconds } from "./dashMediaMeta";
import { hasWatermarkedCopy } from "./dashLibraryUtils";
import { downloadOriginalImageFile, downloadTypeLabel } from "./dashOriginalDownload";
import { thumbBoxStyle } from "./dashThumbAspect";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import * as Dialog from "@radix-ui/react-dialog";
import type { Video } from "@/components/video/VideoGrid";
import type { ImageRecord } from "@/hooks/useImages";
import { useImageCardActions } from "@/hooks/useImageActions";
import { useToast } from "@/hooks/useToast";
import { imageProcessedVerificationUrl } from "@/lib/image-verification-url";
import { TrashIcon } from "lucide-react";

const REPLACE_WATERMARK_BODY =
  "Saivd will make a new watermarked copy and overwrite the current one. This can't be undone. Your share links keep working and will show the new copy. Copies already downloaded or posted elsewhere may no longer check out.";

/**
 * Quiet More menu for a watermarked copy: replace (local confirm) and delete
 * (calls the existing onDeleteWatermarked → DeleteWatermarkedConfirmDialog flow).
 */
function WatermarkedCopyMoreMenu({
  disabled,
  onReplace,
  onDeleteWatermarked,
}: {
  disabled?: boolean;
  onReplace: () => void;
  onDeleteWatermarked: () => void;
}) {
  const [replaceOpen, setReplaceOpen] = useState(false);
  const descriptionId = useId();

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={styles.dashQuietTextBtn}
            aria-label="More watermarked copy actions"
          >
            More
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem
            disabled={disabled}
            onSelect={() => {
              setReplaceOpen(true);
            }}
          >
            Replace watermarked copy
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            disabled={disabled}
            onSelect={() => {
              onDeleteWatermarked();
            }}
          >
            Delete watermarked copy
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog.Root open={replaceOpen} onOpenChange={setReplaceOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.dashReplaceOverlay} />
          <Dialog.Content
            className={styles.dashReplaceDialog}
            aria-describedby={descriptionId}
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              const cancel = (event.currentTarget as HTMLElement).querySelector<HTMLButtonElement>(
                "[data-replace-cancel]",
              );
              cancel?.focus();
            }}
          >
            <Dialog.Title className={styles.dashReplaceTitle}>
              Replace the watermarked copy?
            </Dialog.Title>
            <Dialog.Description id={descriptionId} className={styles.dashReplaceBody}>
              {REPLACE_WATERMARK_BODY}
            </Dialog.Description>
            <div className={styles.dashReplaceActions}>
              <button
                type="button"
                data-replace-cancel
                className={styles.dashReplaceCancel}
                onClick={() => setReplaceOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.dashReplaceConfirm}
                disabled={disabled}
                onClick={() => {
                  setReplaceOpen(false);
                  onReplace();
                }}
              >
                Replace copy
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

type VideoWithDuration = Video & { duration?: number | null };

/** When the record has no width/height, adopt natural image size after load. */
function useNaturalSize(recordW: number | null | undefined, recordH: number | null | undefined) {
  const hasRecord =
    recordW != null &&
    recordH != null &&
    Number.isFinite(recordW) &&
    Number.isFinite(recordH) &&
    recordW > 0 &&
    recordH > 0;
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const width = hasRecord ? recordW : natural?.w ?? null;
  const height = hasRecord ? recordH : natural?.h ?? null;
  const onImgLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    if (hasRecord) return;
    const img = e.currentTarget;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      setNatural({ w: img.naturalWidth, h: img.naturalHeight });
    }
  };
  return { width, height, onImgLoad };
}

function CardHead({
  filename,
  detailLine,
  deleteControl,
  collapseControl,
}: {
  filename: string;
  detailLine: string;
  deleteControl: ReactNode;
  collapseControl?: ReactNode;
}) {
  return (
    <div className={styles.dashCardHead}>
      <div className={styles.dashCardHeadText}>
        <h3 className={styles.dashCardTitle} title={filename}>
          {filename}
        </h3>
        {detailLine ? <p className={styles.dashFileDetails}>{detailLine}</p> : null}
      </div>
      <div className={styles.dashCardHeadActions}>
        {collapseControl}
        {deleteControl}
      </div>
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
  collapseControl?: ReactNode;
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
  collapseControl,
}: DashboardVideoCardProps) {
  const hasWatermarked = hasWatermarkedCopy(video);
  const durationLabel = formatDurationSeconds((video as VideoWithDuration).duration);
  const normalizing =
    video.normalization_status === "pending" || video.normalization_status === "normalizing";
  // Video records expose source_display_aspect, not width/height — keep 16:9.
  const wmThumbStyle = thumbBoxStyle(null, null, "watermarked", "16 / 9");
  const origThumbStyle = thumbBoxStyle(null, null, "original", "16 / 9");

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
        collapseControl={collapseControl}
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

      <div className={styles.dashWmShare}>
        <div className={`${styles.dashLabelCell} ${styles.dashWmLabel}`}>
          <h4 className={styles.dashAlignedHeading}>Watermarked</h4>
        </div>
        <div className={`${styles.dashLabelCell} ${styles.dashShareLabel}`}>
          <h4 className={styles.dashAlignedHeading}>Share</h4>
        </div>
        <div className={styles.dashWmCol}>
          <button
            type="button"
            className={styles.dashWmThumb}
            style={wmThumbStyle}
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
            {durationLabel ? (
              <span className={styles.dashDurationBadge} aria-label={`Duration ${durationLabel}`}>
                {durationLabel}
              </span>
            ) : null}
          </button>
          {!hasWatermarked ? (
            <div className={styles.dashThumbActions}>
              <OutlineButton
                onClick={() => onCreateWatermark(video)}
                disabled={normalizing || !video.original_url}
              >
                Create watermark
              </OutlineButton>
            </div>
          ) : null}
        </div>

        <div className={styles.dashShareHost}>
          <MediaSharePanel
            mediaKind="video"
            mediaId={video.id}
            filename={video.filename}
            publicLinksEnabled={hasWatermarked}
            libraryActions={
              hasWatermarked ? (
                <div className={styles.dashShareLibraryRow}>
                  <OutlineButton onClick={() => onDownload(video, "watermarked")}>
                    Download watermarked .saivd
                  </OutlineButton>
                  <WatermarkedCopyMoreMenu
                    disabled={normalizing}
                    onReplace={() => onCreateWatermark(video)}
                    onDeleteWatermarked={() => onDeleteWatermarked(video)}
                  />
                </div>
              ) : undefined
            }
          />
        </div>
      </div>

      <div className={styles.dashOriginalRow}>
        <button
          type="button"
          className={styles.dashOriginalThumb}
          style={origThumbStyle}
          onClick={() => hasWatermarked && onPlay(video, "watermarked")}
          disabled={isOpening || !hasWatermarked}
          aria-label={`Play watermarked ${video.filename}`}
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
        </div>
      </div>
    </article>
  );
}

export type DashboardImageCardProps = {
  image: ImageRecord;
  detailLine: string;
  onRefresh: () => void;
  /** Fired when Create/Refresh watermark is clicked (session wait tracking). */
  onWatermarkRequested?: () => void;
  onDelete: (id: string) => Promise<void>;
  onDeleteWatermarked: (image: ImageRecord) => void;
  displayFilter?: string;
  conversionRevision?: string;
  collapseControl?: ReactNode;
};

export function DashboardImageCard({
  image,
  detailLine,
  onRefresh,
  onWatermarkRequested,
  onDelete,
  onDeleteWatermarked,
  displayFilter,
  conversionRevision,
  collapseControl,
}: DashboardImageCardProps) {
  const {
    deleting,
    isWatermarking,
    isProcessing,
    handleCreateWatermark,
    handleDownloadEnvelope,
    handleDelete,
  } = useImageCardActions(image, onDelete, onRefresh);

  const requestWatermark = () => {
    onWatermarkRequested?.();
    void handleCreateWatermark();
  };
  const { toast } = useToast();
  const [downloadingOriginal, setDownloadingOriginal] = useState(false);

  const hasWatermarked = hasWatermarkedCopy(image) && !isWatermarking;
  const [viewerOpen, setViewerOpen] = useState(false);
  const originalTypeLabel = downloadTypeLabel(image.content_type, image.filename);
  const wmSize = useNaturalSize(image.width, image.height);
  const origSize = useNaturalSize(image.width, image.height);
  const wmThumbStyle = thumbBoxStyle(wmSize.width, wmSize.height, "watermarked");
  const origThumbStyle = thumbBoxStyle(origSize.width, origSize.height, "original");

  const imgStyle: CSSProperties | undefined = displayFilter ? { filter: displayFilter } : undefined;
  const watermarkedPreview = imageProcessedVerificationUrl(image.id);

  const openWatermarkedViewer = () => {
    if (!hasWatermarked) return;
    setViewerOpen(true);
  };

  const handleDownloadOriginalFile = async () => {
    setDownloadingOriginal(true);
    try {
      await downloadOriginalImageFile(image.id, image.filename);
      toast({
        title: "Download started",
        description: image.filename,
        variant: "success",
      });
    } catch (error) {
      toast({
        title: "Download failed",
        description: error instanceof Error ? error.message : "Failed to download original file.",
        variant: "error",
      });
    } finally {
      setDownloadingOriginal(false);
    }
  };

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
        collapseControl={collapseControl}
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

      <div className={styles.dashWmShare}>
        <div className={`${styles.dashLabelCell} ${styles.dashWmLabel}`}>
          <h4 className={styles.dashAlignedHeading}>Watermarked</h4>
          {watermarkedStatus ? <span className={styles.dashStatus}>{watermarkedStatus}</span> : null}
        </div>
        <div className={`${styles.dashLabelCell} ${styles.dashShareLabel}`}>
          <h4 className={styles.dashAlignedHeading}>Share</h4>
        </div>
        <div className={styles.dashWmCol}>
          <button
            type="button"
            className={styles.dashWmThumb}
            style={wmThumbStyle}
            onClick={openWatermarkedViewer}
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
                onLoad={wmSize.onImgLoad}
              />
            ) : (
              <span className={styles.dashThumbEmpty}>
                {isProcessing ? "Watermarking…" : "No watermarked copy yet"}
              </span>
            )}
          </button>
          {!hasWatermarked ? (
            <div className={styles.dashThumbActions}>
              <OutlineButton
                onClick={requestWatermark}
                disabled={isProcessing || !image.original_url}
              >
                {isWatermarking ? "Creating…" : "Create watermark"}
              </OutlineButton>
            </div>
          ) : null}
        </div>

        <div className={styles.dashShareHost}>
          <MediaSharePanel
            mediaKind="image"
            mediaId={image.id}
            filename={image.filename}
            publicLinksEnabled={hasWatermarked}
            libraryActions={
              hasWatermarked || image.original_url ? (
                <div className={styles.dashShareLibraryRow}>
                  {hasWatermarked ? (
                    <OutlineButton onClick={() => void handleDownloadEnvelope("watermarked")}>
                      Download watermarked .saivd
                    </OutlineButton>
                  ) : null}
                  {image.original_url ? (
                    <OutlineButton
                      onClick={() => void handleDownloadOriginalFile()}
                      disabled={downloadingOriginal}
                    >
                      {downloadingOriginal ? "Downloading…" : `Download ${originalTypeLabel}`}
                    </OutlineButton>
                  ) : null}
                  {hasWatermarked ? (
                    <WatermarkedCopyMoreMenu
                      disabled={isProcessing}
                      onReplace={requestWatermark}
                      onDeleteWatermarked={() => onDeleteWatermarked(image)}
                    />
                  ) : null}
                </div>
              ) : undefined
            }
          />
        </div>
      </div>

      <div className={styles.dashOriginalRow}>
        <button
          type="button"
          className={styles.dashOriginalThumb}
          style={origThumbStyle}
          onClick={openWatermarkedViewer}
          disabled={!hasWatermarked}
          aria-label={`View watermarked ${image.filename}`}
        >
          <OriginalSlotThumb
            imageId={image.id}
            filename={image.filename}
            contentType={image.content_type}
            hasOriginal={Boolean(image.original_url)}
            conversionRevision={conversionRevision}
            imgStyle={imgStyle}
            onImgLoad={origSize.onImgLoad}
          />
        </button>
        <div className={styles.dashOriginalMeta}>
          <div className={styles.dashOriginalLabelRow}>
            <h4 className={styles.dashAlignedHeading}>Original</h4>
            <span className={styles.dashStatus}>{originalStatus}</span>
          </div>
        </div>
      </div>

      {viewerOpen && hasWatermarked ? (
        <DashboardImageViewer
          image={image}
          onClose={() => setViewerOpen(false)}
          displayFilter={displayFilter}
        />
      ) : null}
    </article>
  );
}
