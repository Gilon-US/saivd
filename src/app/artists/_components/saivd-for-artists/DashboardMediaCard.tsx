"use client";

import { useId, useState, type CSSProperties, type ReactNode, type SyntheticEvent } from "react";
import Link from "next/link";
import styles from "./pilot.module.css";
import { cx } from "./ui";
import { MediaSharePanel } from "./MediaSharePanel";
import { DashboardImageViewer } from "./DashboardImageViewer";
import { OriginalSlotThumb } from "./OriginalSlotThumb";
import { formatDurationSeconds } from "./dashMediaMeta";
import { hasWatermarkedCopy } from "./dashLibraryUtils";
import { downloadOriginalImageFile } from "./dashOriginalDownload";
import { content } from "./content";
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
import {
  imageOriginalDownloadUrl,
  imageProcessedVerificationUrl,
  imageStandardizedPreviewUrl,
} from "@/lib/image-verification-url";
import { TrashIcon, XIcon } from "lucide-react";
import SaivdStamp from "../SaivdStamp";
import { DashStatusChip } from "./DashStatusChip";
import { imageDashStatus, videoDashStatus } from "./dashMediaStatus";
import { workPageHref, type WorkKind } from "./screens/WorkPieceScreen";
import { mediaDisplayTitle } from "./mediaDisplayTitle";
import { displayFileName } from "@/lib/display-file-name";

function OriginalPreviewLightbox({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={styles.dashLightbox} />
        <Dialog.Content className={styles.dashOriginalLightbox} aria-describedby={undefined}>
          <Dialog.Title className={styles.visuallyHidden}>{title}</Dialog.Title>
          <button
            type="button"
            className={styles.dashOriginalLightboxClose}
            onClick={onClose}
            aria-label="Close"
          >
            <XIcon className="h-5 w-5" aria-hidden="true" />
          </button>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const REPLACE_WATERMARK_BODY =
  "Saivd will make a new watermarked copy and overwrite the current one. This can't be undone. Your share links keep working and will show the new copy. Copies already downloaded or posted elsewhere may no longer check out.";

/**
 * Quiet More menu for a watermarked copy: view original preview, replace
 * (local confirm), and delete (onDeleteWatermarked → DeleteWatermarkedConfirmDialog).
 */
function WatermarkedCopyMoreMenu({
  workKind,
  workId,
  disabled,
  onViewOriginal,
  viewOriginalEnabled,
  onReplace,
  onDeleteWatermarked,
}: {
  workKind: WorkKind;
  workId: string;
  disabled?: boolean;
  onViewOriginal?: () => void;
  viewOriginalEnabled?: boolean;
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
          <DropdownMenuItem asChild>
            <Link href={workPageHref(workKind, workId)}>Open work page</Link>
          </DropdownMenuItem>
          {onViewOriginal ? (
            <DropdownMenuItem
              disabled={!viewOriginalEnabled}
              onSelect={() => {
                onViewOriginal();
              }}
            >
              View original
            </DropdownMenuItem>
          ) : null}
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
  displayTitle,
  detailLine,
  deleteControl,
  collapseControl,
  selectControl,
  showStamp = false,
}: {
  displayTitle: string;
  detailLine: string;
  deleteControl: ReactNode;
  collapseControl?: ReactNode;
  selectControl?: ReactNode;
  /** Full view: Saivd stamp at Library size (never under 48px). */
  showStamp?: boolean;
}) {
  return (
    <div className={styles.dashCardHead}>
      <div className={styles.dashCardHeadLead}>
        {selectControl}
        <div className={styles.dashCardHeadText}>
          <h3 className={styles.dashCardTitle} title={displayTitle}>
            {displayTitle}
          </h3>
          {detailLine ? <p className={styles.dashFileDetails}>{detailLine}</p> : null}
        </div>
      </div>
      <div className={styles.dashCardHeadActions}>
        {collapseControl}
        {showStamp ? <SaivdStamp size={48} /> : null}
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

function PrimaryDownloadButton({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={styles.dashShareDownloadPrimary}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function QuietDownloadButton({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={styles.dashShareDownloadQuiet}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function OriginalDownloadBlock({
  downloading,
  onDownload,
}: {
  downloading: boolean;
  onDownload: () => void;
}) {
  return (
    <div className={styles.dashOriginalDownloadBlock}>
      <QuietDownloadButton onClick={onDownload} disabled={downloading}>
        {downloading ? content.dashboard.downloading : content.dashboard.downloadOriginalNotSealed}
      </QuietDownloadButton>
      <p className={styles.dashOriginalDownloadNote}>{content.dashboard.downloadOriginalNote}</p>
    </div>
  );
}

export type DashboardVideoCardProps = {
  video: Video;
  detailLine: string;
  isOpening: boolean;
  onPlay: (video: Video, variant: "original" | "watermarked") => void;
  onDownload: (video: Video, variant: "upload" | "watermarked") => void;
  onDownloadOriginal: (video: Video) => void | Promise<void>;
  onCreateWatermark: (video: Video) => void;
  onRetryPreparation: (video: Video) => void;
  retryingPreparation?: boolean;
  onDeleteWatermarked: (video: Video) => void;
  onDelete: (video: Video) => void;
  collapseControl?: ReactNode;
  /** Compact-wall expand: modest true-aspect thumb beside share. */
  compactExpand?: boolean;
  selectMode?: boolean;
  selected?: boolean;
  onSelectedChange?: (next: boolean) => void;
};

export function DashboardVideoCard({
  video,
  detailLine,
  isOpening,
  onPlay,
  onDownload,
  onDownloadOriginal,
  onCreateWatermark,
  onRetryPreparation,
  retryingPreparation = false,
  onDeleteWatermarked,
  onDelete,
  collapseControl,
  compactExpand = false,
  selectMode = false,
  selected = false,
  onSelectedChange,
}: DashboardVideoCardProps) {
  const hasWatermarked = hasWatermarkedCopy(video);
  const [originalOpen, setOriginalOpen] = useState(false);
  const [downloadingOriginal, setDownloadingOriginal] = useState(false);
  const hasOriginalFile = Boolean(video.original_url) && !video.original_purged_at;
  const durationLabel = formatDurationSeconds((video as VideoWithDuration).duration);

  const handleDownloadOriginalFile = async () => {
    setDownloadingOriginal(true);
    try {
      await onDownloadOriginal(video);
    } finally {
      setDownloadingOriginal(false);
    }
  };
  const normalizing =
    video.normalization_status === "pending" || video.normalization_status === "normalizing";
  const originalSrc =
    video.preview_thumbnail_data ||
    (video.original_thumbnail_url && !video.original_thumbnail_url.includes("placeholder-video-thumbnail")
      ? video.original_thumbnail_url
      : null);

  // Prefer the watermarked thumb; fall back to upload preview (same as staff VideoGrid).
  // Do not use original_thumbnail_url here — that belongs to View original / no-wm cards.
  const watermarkedSrc =
    video.processed_thumbnail_url || video.preview_thumbnail_data || null;
  const primarySrc = hasWatermarked ? watermarkedSrc : originalSrc;
  const status = videoDashStatus(video);
  const thumbAr =
    typeof video.source_display_aspect === "number" &&
    Number.isFinite(video.source_display_aspect) &&
    video.source_display_aspect > 0
      ? video.source_display_aspect
      : 16 / 9;
  const thumbStyle = {
    ["--dash-thumb-ar" as string]: String(thumbAr),
  } as CSSProperties;

  return (
    <article
      className={cx(
        styles.dashCard,
        compactExpand && styles.dashCardCompactExpand,
        selected && styles.dashCardSelected,
      )}
    >
      <CardHead
        displayTitle={mediaDisplayTitle(video)}
        detailLine={detailLine}
        collapseControl={collapseControl}
        showStamp={!compactExpand}
        selectControl={
          selectMode ? (
            <label className={styles.dashSelectCheck}>
              <span className={styles.visuallyHidden}>Select {mediaDisplayTitle(video)}</span>
              <input
                type="checkbox"
                checked={selected}
                onChange={(e) => onSelectedChange?.(e.target.checked)}
              />
            </label>
          ) : null
        }
        deleteControl={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={styles.dashCardDelete}
            onClick={() => onDelete(video)}
            aria-label={`Delete ${displayFileName(video.filename)}`}
            title={`Delete ${displayFileName(video.filename)}`}
          >
            <TrashIcon className="h-4 w-4" />
          </Button>
        }
      />

      <div className={styles.dashWmShare}>
        <div className={styles.dashStatusRow}>
          <DashStatusChip status={status} />
          {video.normalization_status === "failed" ? (
            <OutlineButton
              onClick={() => onRetryPreparation(video)}
              disabled={retryingPreparation}
            >
              {retryingPreparation ? "Retrying…" : "Retry preparation"}
            </OutlineButton>
          ) : null}
        </div>
        <div className={styles.dashWmEqualPair}>
          <button
            type="button"
            className={styles.dashWmThumb}
            style={thumbStyle}
            onClick={() => onPlay(video, "watermarked")}
            disabled={!hasWatermarked || isOpening}
            aria-label={
              hasWatermarked
                ? `Play watermarked ${displayFileName(video.filename)}`
                : `Original preview for ${displayFileName(video.filename)}`
            }
          >
            {isOpening ? (
              <span className={styles.dashThumbBusy}>
                <LoadingSpinner size="sm" />
              </span>
            ) : null}
            {primarySrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={primarySrc}
                alt={hasWatermarked ? "" : `${displayFileName(video.filename)} — Original`}
                className={styles.dashThumbImg}
              />
            ) : (
              <span className={styles.dashThumbEmpty}>
                {hasWatermarked
                  ? "Preview unavailable"
                  : normalizing
                    ? "Preparing…"
                    : "No watermarked copy yet"}
              </span>
            )}
            {durationLabel ? (
              <span className={styles.dashDurationBadge} aria-label={`Duration ${durationLabel}`}>
                {durationLabel}
              </span>
            ) : null}
          </button>

          <div className={styles.dashShareHost}>
            <MediaSharePanel
              mediaKind="video"
              mediaId={video.id}
              filename={video.filename}
              publicLinksEnabled={hasWatermarked}
              libraryActions={
                hasWatermarked || hasOriginalFile ? (
                  <div className={styles.dashShareLibraryRow}>
                    {hasWatermarked ? (
                      <PrimaryDownloadButton onClick={() => onDownload(video, "watermarked")}>
                        {content.dashboard.downloadSealedCopy}
                      </PrimaryDownloadButton>
                    ) : null}
                    {hasOriginalFile ? (
                      <OriginalDownloadBlock
                        downloading={downloadingOriginal}
                        onDownload={() => void handleDownloadOriginalFile()}
                      />
                    ) : null}
                    {hasWatermarked ? (
                      <WatermarkedCopyMoreMenu
                        workKind="video"
                        workId={video.id}
                        disabled={normalizing}
                        viewOriginalEnabled={Boolean(originalSrc)}
                        onViewOriginal={() => setOriginalOpen(true)}
                        onReplace={() => onCreateWatermark(video)}
                        onDeleteWatermarked={() => onDeleteWatermarked(video)}
                      />
                    ) : null}
                  </div>
                ) : undefined
              }
            />
          </div>
        </div>

        <div className={styles.dashWmBelow}>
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
      </div>

      <OriginalPreviewLightbox
        open={originalOpen && Boolean(originalSrc)}
        onClose={() => setOriginalOpen(false)}
        title={`Original preview — ${displayFileName(video.filename)}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={originalSrc || ""} alt={`${displayFileName(video.filename)} — Original`} className={styles.dashLightboxImg} />
      </OriginalPreviewLightbox>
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
  /** Compact-wall expand: modest true-aspect thumb beside share. */
  compactExpand?: boolean;
  selectMode?: boolean;
  selected?: boolean;
  onSelectedChange?: (next: boolean) => void;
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
  compactExpand = false,
  selectMode = false,
  selected = false,
  onSelectedChange,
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
  const status = imageDashStatus(image, isWatermarking || isProcessing);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [originalOpen, setOriginalOpen] = useState(false);
  const [originalLightboxSrc, setOriginalLightboxSrc] = useState(() =>
    imageStandardizedPreviewUrl(image.id, conversionRevision),
  );
  const imgNatural = useNaturalSize(image.width, image.height);

  const imgStyle: CSSProperties | undefined = displayFilter ? { filter: displayFilter } : undefined;
  const watermarkedPreview = imageProcessedVerificationUrl(image.id);
  const hasOriginal = Boolean(image.original_url);
  const naturalAr =
    imgNatural.width &&
    imgNatural.height &&
    imgNatural.width > 0 &&
    imgNatural.height > 0
      ? imgNatural.width / imgNatural.height
      : 16 / 9;
  const thumbAr = naturalAr;
  const thumbStyle = {
    ["--dash-thumb-ar" as string]: String(thumbAr),
  } as CSSProperties;

  const openWatermarkedViewer = () => {
    if (!hasWatermarked) return;
    setViewerOpen(true);
  };

  const openOriginalPreview = () => {
    if (!hasOriginal) return;
    setOriginalLightboxSrc(imageStandardizedPreviewUrl(image.id, conversionRevision));
    setOriginalOpen(true);
  };

  const handleDownloadOriginalFile = async () => {
    setDownloadingOriginal(true);
    try {
      await downloadOriginalImageFile(image.id, image.filename);
      toast({
        title: "Download started",
        description: displayFileName(image.filename),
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

  return (
    <article
      className={cx(
        styles.dashCard,
        compactExpand && styles.dashCardCompactExpand,
        selected && styles.dashCardSelected,
      )}
    >
      <CardHead
        displayTitle={mediaDisplayTitle(image)}
        detailLine={detailLine}
        collapseControl={collapseControl}
        showStamp={!compactExpand}
        selectControl={
          selectMode ? (
            <label className={styles.dashSelectCheck}>
              <span className={styles.visuallyHidden}>Select {mediaDisplayTitle(image)}</span>
              <input
                type="checkbox"
                checked={selected}
                onChange={(e) => onSelectedChange?.(e.target.checked)}
              />
            </label>
          ) : null
        }
        deleteControl={
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={styles.dashCardDelete}
                disabled={deleting}
                aria-label={`Delete ${displayFileName(image.filename)}`}
                title={`Delete ${displayFileName(image.filename)}`}
              >
                {deleting ? <LoadingSpinner size="sm" /> : <TrashIcon className="h-4 w-4" />}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete image?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete <span className="font-medium">{displayFileName(image.filename)}</span> (original and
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
        <div className={styles.dashStatusRow}>
          <DashStatusChip status={status} />
        </div>
        <div className={styles.dashWmEqualPair}>
          <button
            type="button"
            className={styles.dashWmThumb}
            style={thumbStyle}
            onClick={openWatermarkedViewer}
            disabled={!hasWatermarked}
            aria-label={
              hasWatermarked
                ? `View watermarked ${displayFileName(image.filename)}`
                : `Original preview for ${displayFileName(image.filename)}`
            }
          >
            {hasWatermarked ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={watermarkedPreview}
                alt=""
                className={styles.dashThumbImg}
                style={imgStyle}
                onLoad={imgNatural.onImgLoad}
              />
            ) : hasOriginal ? (
              <OriginalSlotThumb
                imageId={image.id}
                filename={image.filename}
                contentType={image.content_type}
                hasOriginal={hasOriginal}
                conversionRevision={conversionRevision}
                imgStyle={imgStyle}
                onImgLoad={imgNatural.onImgLoad}
              />
            ) : (
              <span className={styles.dashThumbEmpty}>
                {isProcessing ? "Watermarking…" : "No watermarked copy yet"}
              </span>
            )}
          </button>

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
                      <PrimaryDownloadButton onClick={() => void handleDownloadEnvelope("watermarked")}>
                        {content.dashboard.downloadSealedCopy}
                      </PrimaryDownloadButton>
                    ) : null}
                    {image.original_url ? (
                      <OriginalDownloadBlock
                        downloading={downloadingOriginal}
                        onDownload={() => void handleDownloadOriginalFile()}
                      />
                    ) : null}
                    {hasWatermarked ? (
                      <WatermarkedCopyMoreMenu
                        workKind="image"
                        workId={image.id}
                        disabled={isProcessing}
                        viewOriginalEnabled={hasOriginal}
                        onViewOriginal={openOriginalPreview}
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

        <div className={styles.dashWmBelow}>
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
      </div>

      {viewerOpen && hasWatermarked ? (
        <DashboardImageViewer
          image={image}
          onClose={() => setViewerOpen(false)}
          displayFilter={displayFilter}
        />
      ) : null}

      <OriginalPreviewLightbox
        open={originalOpen && hasOriginal}
        onClose={() => setOriginalOpen(false)}
        title={`Original preview — ${displayFileName(image.filename)}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={originalLightboxSrc}
          alt={`${displayFileName(image.filename)} — Original`}
          className={styles.dashLightboxImg}
          style={imgStyle}
          onError={() => {
            const fallback = imageOriginalDownloadUrl(image.id);
            setOriginalLightboxSrc((prev) => (prev === fallback ? prev : fallback));
          }}
        />
      </OriginalPreviewLightbox>
    </article>
  );
}
