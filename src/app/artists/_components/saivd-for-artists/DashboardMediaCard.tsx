"use client";

import { useState, type CSSProperties, type ReactNode, type SyntheticEvent } from "react";
import Link from "next/link";
import styles from "./pilot.module.css";
import { cx } from "./ui";
import { MediaSharePanel } from "./MediaSharePanel";
import { DashboardImageViewer } from "./DashboardImageViewer";
import { OriginalSlotThumb } from "./OriginalSlotThumb";
import { formatDurationSeconds } from "./dashMediaMeta";
import { hasWatermarkedCopy } from "./dashLibraryUtils";
import { content } from "./content";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import type { Video } from "@/components/video/VideoGrid";
import type { ImageRecord } from "@/hooks/useImages";
import { useImageCardActions } from "@/hooks/useImageActions";
import { imageProcessedVerificationUrl } from "@/lib/image-verification-url";
import SaivdStamp from "../SaivdStamp";
import { DashStatusChip } from "./DashStatusChip";
import { imageDashStatus, videoDashStatus } from "./dashMediaStatus";
import { imageSendLibraryGate, videoSendLibraryGate } from "./sendLibraryGate";
import { SealingSweep } from "./SealingShield";
import { workPageHref, type WorkKind } from "./screens/WorkPieceScreen";
import { mediaDisplayTitle } from "./mediaDisplayTitle";
import { displayFileName } from "@/lib/display-file-name";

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
  showStamp = false,
}: {
  displayTitle: string;
  detailLine: string;
  deleteControl?: ReactNode;
  collapseControl?: ReactNode;
  /** Full view: Saivd stamp at Library size (never under 48px). */
  showStamp?: boolean;
}) {
  return (
    <div className={styles.dashCardHead}>
      <div className={styles.dashCardHeadLead}>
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
        {deleteControl ?? null}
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

function OutlineActionButton({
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
      className={styles.dashShareOutlineBtn}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function ActionTip({
  tip,
  children,
}: {
  tip: string;
  children: ReactNode;
}) {
  return (
    <span className={styles.dashShareTip}>
      {children}
      <span className={styles.dashShareTipBubble} role="tooltip">
        {tip}
      </span>
    </span>
  );
}

function CardLibraryActions({
  workKind,
  workId,
  hasWatermarked,
  onDownloadSealed,
}: {
  workKind: WorkKind;
  workId: string;
  hasWatermarked: boolean;
  onDownloadSealed: () => void;
}) {
  return (
    <div className={styles.dashShareLibraryRow}>
      <div className={styles.dashShareActionRow}>
        <ActionTip tip={content.dashboard.openWorkPageTip}>
          <Link className={styles.dashShareOutlineBtn} href={workPageHref(workKind, workId)}>
            Open work page
          </Link>
        </ActionTip>
        {hasWatermarked ? (
          <ActionTip tip={content.dashboard.downloadSealedTip}>
            <OutlineActionButton onClick={onDownloadSealed}>
              {content.dashboard.downloadSealedCopy}
            </OutlineActionButton>
          </ActionTip>
        ) : null}
      </div>
    </div>
  );
}

export type DashboardVideoCardProps = {
  video: Video;
  detailLine: string;
  isOpening: boolean;
  onPlay: (video: Video, variant: "original" | "watermarked") => void;
  onDownload: (video: Video, variant: "upload" | "watermarked") => void;
  onCreateWatermark: (video: Video) => void;
  onRetryPreparation: (video: Video) => void;
  retryingPreparation?: boolean;
  collapseControl?: ReactNode;
  /** Compact-wall expand: modest true-aspect thumb beside share. */
  compactExpand?: boolean;
};

export function DashboardVideoCard({
  video,
  detailLine,
  isOpening,
  onPlay,
  onDownload,
  onCreateWatermark,
  onRetryPreparation,
  retryingPreparation = false,
  collapseControl,
  compactExpand = false,
}: DashboardVideoCardProps) {
  const hasWatermarked = hasWatermarkedCopy(video);
  const durationLabel = formatDurationSeconds((video as VideoWithDuration).duration);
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
      )}
    >
      <CardHead
        displayTitle={mediaDisplayTitle(video)}
        detailLine={detailLine}
        collapseControl={collapseControl}
        showStamp={!compactExpand}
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
            {videoSendLibraryGate(video) === "sealing" ? <SealingSweep /> : null}
          </button>

          <div className={styles.dashShareHost}>
            <MediaSharePanel
              mediaKind="video"
              mediaId={video.id}
              filename={video.filename}
              publicLinksEnabled={hasWatermarked}
              sendGate={videoSendLibraryGate(video)}
              libraryActions={
                <CardLibraryActions
                  workKind="video"
                  workId={video.id}
                  hasWatermarked={hasWatermarked}
                  onDownloadSealed={() => onDownload(video, "watermarked")}
                />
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
    </article>
  );
}

export type DashboardImageCardProps = {
  image: ImageRecord;
  detailLine: string;
  onRefresh: () => void;
  /** Fired when Create/Refresh watermark is clicked (session wait tracking). */
  onWatermarkRequested?: () => void;
  displayFilter?: string;
  conversionRevision?: string;
  collapseControl?: ReactNode;
  /** Compact-wall expand: modest true-aspect thumb beside share. */
  compactExpand?: boolean;
};

export function DashboardImageCard({
  image,
  detailLine,
  onRefresh,
  onWatermarkRequested,
  displayFilter,
  conversionRevision,
  collapseControl,
  compactExpand = false,
}: DashboardImageCardProps) {
  const {
    isWatermarking,
    isProcessing,
    handleCreateWatermark,
    handleDownloadEnvelope,
  } = useImageCardActions(image, async () => undefined, onRefresh);

  const requestWatermark = () => {
    onWatermarkRequested?.();
    void handleCreateWatermark();
  };

  const hasWatermarked = hasWatermarkedCopy(image) && !isWatermarking;
  const status = imageDashStatus(image, isWatermarking || isProcessing);
  const [viewerOpen, setViewerOpen] = useState(false);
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

  return (
    <article
      className={cx(
        styles.dashCard,
        compactExpand && styles.dashCardCompactExpand,
      )}
    >
      <CardHead
        displayTitle={mediaDisplayTitle(image)}
        detailLine={detailLine}
        collapseControl={collapseControl}
        showStamp={!compactExpand}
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
            {imageSendLibraryGate(image, isWatermarking || isProcessing) === "sealing" ? (
              <SealingSweep />
            ) : null}
          </button>

          <div className={styles.dashShareHost}>
            <MediaSharePanel
              mediaKind="image"
              mediaId={image.id}
              filename={image.filename}
              publicLinksEnabled={hasWatermarked}
              sendGate={imageSendLibraryGate(image, isWatermarking || isProcessing)}
              libraryActions={
                <CardLibraryActions
                  workKind="image"
                  workId={image.id}
                  hasWatermarked={hasWatermarked}
                  onDownloadSealed={() => void handleDownloadEnvelope("watermarked")}
                />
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
    </article>
  );
}
