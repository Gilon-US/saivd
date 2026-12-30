"use client";

/**
 * Signed-in owner Work page — Saivd registration record.
 * Left: record (seal, artist, statement, registry details).
 * Right: registered content (smaller panel).
 */

import Link from "next/link";
import { useMemo, useState } from "react";
import { VideoPlayer } from "@/components/video/VideoPlayer";
import { useProfile } from "@/contexts/ProfileContext";
import { useImages, type ImageRecord } from "@/hooks/useImages";
import { useImageCardActions } from "@/hooks/useImageActions";
import { useVideoActions } from "@/hooks/useVideoActions";
import { useVideos } from "@/hooks/useVideos";
import { useToast } from "@/hooks/useToast";
import { imageProcessedVerificationUrl } from "@/lib/image-verification-url";
import styles from "../../ArtistWork.module.css";
import {
  dashMediaStatusMeta,
  imageDashStatus,
  videoDashStatus,
} from "../dashMediaStatus";
import { hasWatermarkedCopy } from "../dashLibraryUtils";
import { downloadOriginalImageFile } from "../dashOriginalDownload";
import { content } from "../content";
import { mediaDisplayTitle } from "../mediaDisplayTitle";
import { displayFileName } from "@/lib/display-file-name";
import SaivdStamp from "../../SaivdStamp";
import { Shell, cx } from "../ui";
import { SendToLibraryControl } from "../SendToLibraryControl";
import {
  c2paStatusLabel,
  formatOwnerLocationLine,
  type C2paStatus,
  type LocationVisibility,
  type MediaProvenanceFields,
} from "@/lib/media-provenance";

export type WorkKind = "video" | "image";

type WorkPieceScreenProps = {
  kind: WorkKind;
  id: string;
};

const EMPTY_IMAGE: ImageRecord = {
  id: "",
  user_id: "",
  filename: "",
  original_url: null,
  processed_url: null,
  width: null,
  height: null,
  watermark_error: null,
  watermarked_at: null,
  file_size: null,
  content_type: null,
  status: "uploaded",
  created_at: "",
  updated_at: "",
};

function formatRegisteredLine(date: Date): string {
  const parts = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  const dayPeriod = get("dayPeriod");
  const time = dayPeriod
    ? `${get("hour")}:${get("minute")} ${dayPeriod}`
    : `${get("hour")}:${get("minute")}`;
  return `${get("month")} ${get("day")}, ${get("year")} at ${time} ${get("timeZoneName")}`
    .replace(/\s+/g, " ")
    .trim();
}

function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function firstName(full: string): string {
  return full.trim().split(/\s+/)[0] || full;
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M8 5.5v13l11-6.5L8 5.5z" fill="currentColor" />
    </svg>
  );
}

export function workPageHref(kind: WorkKind, id: string): string {
  return `/artists/work/${kind}/${id}`;
}

export default function WorkPieceScreen({ kind, id }: WorkPieceScreenProps) {
  const { profile } = useProfile();
  const artistName = profile?.display_name?.trim() || profile?.email || "You";
  const shortName = firstName(artistName);
  const avatarSrc = profile?.photo || profile?.avatar_url || null;
  const initial = artistName.trim().charAt(0).toUpperCase() || "A";

  const {
    videos,
    isLoading: videosLoading,
    refresh: refreshVideos,
    refreshSilently: refreshVideosSilently,
  } = useVideos({ limit: 100, sortBy: "upload_date", sortOrder: "desc" });
  const {
    images,
    isLoading: imagesLoading,
    refresh: refreshImages,
  } = useImages({ limit: 100 });

  const videoActions = useVideoActions({
    videos,
    onRefresh: refreshVideos,
    onSilentRefresh: refreshVideosSilently,
  });

  const video = useMemo(
    () => (kind === "video" ? videos.find((v) => v.id === id) ?? null : null),
    [kind, videos, id],
  );
  const image = useMemo(
    () => (kind === "image" ? images.find((img) => img.id === id) ?? null : null),
    [kind, images, id],
  );

  const imageActions = useImageCardActions(image ?? EMPTY_IMAGE, async () => {}, refreshImages);
  const { toast } = useToast();

  const [licenseOpen, setLicenseOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [downloadingOriginal, setDownloadingOriginal] = useState(false);

  const loading = kind === "video" ? videosLoading : imagesLoading;
  const found = kind === "video" ? Boolean(video) : Boolean(image);

  const filename = video?.filename ?? image?.filename ?? "";
  const displayTitle = video
    ? mediaDisplayTitle(video)
    : image
      ? mediaDisplayTitle(image)
      : "";
  const caption = (video?.caption ?? image?.caption)?.trim() || "";
  const provenanceFields: MediaProvenanceFields = {
    location_lat: video?.location_lat ?? image?.location_lat ?? null,
    location_lng: video?.location_lng ?? image?.location_lng ?? null,
    location_label: video?.location_label ?? image?.location_label ?? null,
    location_visibility: (video?.location_visibility ??
      image?.location_visibility ??
      null) as LocationVisibility | null,
    location_source: (video?.location_source ?? image?.location_source ?? null) as
      | MediaProvenanceFields["location_source"]
      | null,
    c2pa_status: (video?.c2pa_status ?? image?.c2pa_status ?? null) as C2paStatus | null,
    c2pa_issuer: video?.c2pa_issuer ?? image?.c2pa_issuer ?? null,
  };
  const locationLine = formatOwnerLocationLine(provenanceFields);
  const c2paLine = c2paStatusLabel(provenanceFields.c2pa_status ?? "none");
  const c2paIssuer = provenanceFields.c2pa_issuer?.trim() || null;
  const createdRaw = video?.upload_date ?? image?.created_at ?? null;
  const createdAt = createdRaw ? new Date(createdRaw) : null;
  const registeredLine = createdAt ? formatRegisteredLine(createdAt) : null;
  const shortDate = createdAt ? formatShortDate(createdAt) : null;

  const statusLabel = video
    ? dashMediaStatusMeta(videoDashStatus(video)).label
    : image
      ? dashMediaStatusMeta(imageDashStatus(image)).label
      : "—";

  const ready = video
    ? hasWatermarkedCopy(video)
    : image
      ? hasWatermarkedCopy(image)
      : false;

  const videoThumb =
    video &&
    (video.processed_thumbnail_url ||
      video.preview_thumbnail_data ||
      (video.original_thumbnail_url &&
      !video.original_thumbnail_url.includes("placeholder-video-thumbnail")
        ? video.original_thumbnail_url
        : null));

  const imageSrc = image && ready ? imageProcessedVerificationUrl(image.id) : null;

  const playVideo = () => {
    if (!video || !ready) return;
    void videoActions.handleVideoClick(video, "watermarked");
  };

  const download = () => {
    if (!ready) return;
    if (video) void videoActions.handleDownloadEnvelope(video, "watermarked");
    if (image) void imageActions.handleDownloadEnvelope("watermarked");
  };

  const hasOriginalFile = video
    ? Boolean(video.original_url) && !video.original_purged_at
    : Boolean(image?.original_url);

  const downloadOriginal = async () => {
    if (!hasOriginalFile || downloadingOriginal) return;
    setDownloadingOriginal(true);
    try {
      if (video) {
        await videoActions.handleDownloadOriginal(video);
        return;
      }
      if (image) {
        await downloadOriginalImageFile(image.id, image.filename);
        toast({
          title: "Download started",
          description: displayFileName(image.filename),
          variant: "success",
        });
      }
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

  if (!loading && !found) {
    return (
      <Shell showMockBanner={false}>
        <div className={styles.page}>
          <div className={cx(styles.container, styles.notFound)}>
            <p>We couldn&apos;t find this registration record.</p>
            <Link href="/artists/dashboard" className={cx(styles.btn, styles.btnPaper)}>
              Back to dashboard
            </Link>
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell showMockBanner={false}>
      <div className={styles.page}>
        <div className={styles.body}>
          <div className={styles.container}>
            <div className={styles.layout}>
              <div className={styles.sideCol}>
                <aside className={styles.record} aria-label="Registered with Saivd">
                  <div className={styles.certTop}>
                    <div className={styles.certHeading}>
                      <p className={styles.eyebrow}>Saivd</p>
                      <h1 className={styles.certDocTitle}>Registered with Saivd</h1>
                      <p className={styles.certDocMeta}>
                        {kind === "video" ? "Video" : "Image"}
                        {shortDate ? ` · Registered ${shortDate}` : ""}
                      </p>
                    </div>
                    <span className={styles.stampWrap}>
                      <SaivdStamp size={72} />
                      <span className={styles.stampLabel}>Registered</span>
                    </span>
                  </div>

                  <Link href="/artists/profile" className={styles.identity}>
                    {avatarSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={avatarSrc} alt="" className={styles.photo} />
                    ) : (
                      <span className={cx(styles.photo, styles.photoFallback)} aria-hidden="true">
                        {initial}
                      </span>
                    )}
                    <span className={styles.identityText}>
                      <span className={styles.artistName}>{artistName}</span>
                      {shortDate ? (
                        <span className={styles.artistSub}>Registrant · {shortDate}</span>
                      ) : (
                        <span className={styles.artistSub}>Registrant</span>
                      )}
                    </span>
                  </Link>

                  <p className={styles.statement}>
                    {shortDate
                      ? `This file was registered by ${artistName} on ${shortDate}.`
                      : `This file was registered by ${artistName}.`}
                  </p>
                  <p className={styles.note}>
                    Saivd records the registrant and the time of registration for this exact file.
                    An edited or re-encoded copy will not match this record.
                  </p>

                  <hr className={styles.rule} />

                  <Link href="/artists/profile" className={styles.profileLink}>
                    All work by {artistName} →
                  </Link>

                  <div className={styles.certActions}>
                    <button
                      type="button"
                      className={cx(styles.btn, styles.btnGhost, styles.btnBlock)}
                      aria-expanded={licenseOpen}
                      aria-controls="license-preview-panel"
                      onClick={() => setLicenseOpen((v) => !v)}
                    >
                      {kind === "video" ? "License this clip" : "License this image"}
                    </button>
                    {licenseOpen ? (
                      <div
                        id="license-preview-panel"
                        className={styles.licensePanel}
                        role="region"
                        aria-label="License preview"
                      >
                        <p className={styles.note}>
                          Licensing is not open yet. When it is, requests will start here. Nothing
                          is charged until you accept.
                        </p>
                        <p className={styles.previewNote}>Preview: licensing isn&apos;t connected yet.</p>
                        <button
                          type="button"
                          className={styles.textBtn}
                          onClick={() => setLicenseOpen(false)}
                        >
                          Close
                        </button>
                      </div>
                    ) : null}
                  </div>

                  <details
                    className={styles.details}
                    open={detailsOpen}
                    onToggle={(e) => setDetailsOpen((e.target as HTMLDetailsElement).open)}
                  >
                    <summary>Record details</summary>
                    <dl className={styles.records}>
                      {(
                        [
                          ["Registered by", artistName],
                          ["Registered on", registeredLine ?? "—"],
                          ["Title", displayTitle || "—"],
                          ["Caption", caption || "—"],
                          ["File", displayFileName(filename) || "—"],
                          ["Type", kind === "video" ? "Video" : "Image"],
                          ["Saivd status", statusLabel],
                          [
                            "C2PA (original)",
                            c2paIssuer ? `${c2paLine} · ${c2paIssuer}` : c2paLine,
                          ],
                          ["Location", locationLine ?? "—"],
                        ] as const
                      ).map(([label, value]) => (
                        <div key={label} className={styles.recordRow}>
                          <dt className={styles.recordLabel}>{label}</dt>
                          <dd className={styles.recordValue}>{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <p className={styles.note}>
                      C2PA reflects the original file at bind time. Saivd watermark status is
                      separate and applies to your processed copy.
                    </p>
                  </details>
                </aside>
              </div>

              <div className={styles.stageCol}>
                <section className={styles.evidence} aria-label="Registered content">
                  <p className={styles.evidenceLabel}>Registered content</p>

                  <div
                    className={cx(
                      styles.stage,
                      (loading || !ready || (kind === "video" && !videoThumb)) &&
                        styles.stageStripes,
                    )}
                  >
                    {displayTitle ? <span className={styles.playerFile}>{displayTitle}</span> : null}
                    {loading ? (
                      <div className={styles.stagePlaceholder}>Loading…</div>
                    ) : !ready ? (
                      <div className={styles.stagePlaceholder}>{statusLabel}</div>
                    ) : kind === "image" && imageSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={imageSrc} alt={displayTitle || displayFileName(filename)} className={styles.stageMedia} />
                    ) : kind === "video" ? (
                      <>
                        {videoThumb ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={videoThumb} alt="" className={styles.stageMedia} />
                        ) : (
                          <div className={styles.stagePlaceholder} aria-hidden="true" />
                        )}
                        <button
                          type="button"
                          className={styles.playHit}
                          onClick={playVideo}
                          disabled={videoActions.isOpeningVideo === id}
                          aria-label={`Play ${displayTitle || displayFileName(filename)}`}
                        >
                          <span className={styles.playDisc}>
                            <PlayIcon />
                          </span>
                        </button>
                      </>
                    ) : (
                      <div className={styles.stagePlaceholder}>{statusLabel}</div>
                    )}
                  </div>

                  <div className={styles.fileMeta}>
                    <p className={styles.fileName}>{loading ? "…" : displayTitle || "—"}</p>
                    {caption ? <p className={styles.fileCaption}>{caption}</p> : null}
                    <p className={styles.fileKind}>
                      {kind === "video" ? "Video" : "Image"} · {shortName} / Saivd
                      {ready ? " · Watermarked copy" : statusLabel ? ` · ${statusLabel}` : ""}
                    </p>
                  </div>

                  <div className={styles.evidenceActions}>
                    <SendToLibraryControl
                      mediaKind={kind}
                      mediaId={id}
                      filename={filename || displayTitle || "this piece"}
                      buttonClassName={cx(styles.btn, styles.btnPaper)}
                    />
                    {ready ? (
                      <button
                        type="button"
                        className={cx(styles.btn, styles.btnPaper)}
                        onClick={download}
                      >
                        Download
                      </button>
                    ) : null}
                  </div>
                  {hasOriginalFile ? (
                    <div className={styles.originalDownload}>
                      <button
                        type="button"
                        className={cx(styles.btn, styles.btnPaper)}
                        onClick={() => void downloadOriginal()}
                        disabled={downloadingOriginal}
                      >
                        {downloadingOriginal
                          ? content.dashboard.downloading
                          : content.dashboard.downloadOriginalNotSealed}
                      </button>
                      <p className={styles.originalDownloadNote}>
                        {content.dashboard.downloadOriginalNote}
                      </p>
                    </div>
                  ) : null}
                </section>
              </div>
            </div>
          </div>
        </div>
      </div>

      {videoActions.videoPlayer.videoUrl ? (
        <VideoPlayer
          videoUrl={videoActions.videoPlayer.videoUrl ?? ""}
          videoId={videoActions.videoPlayer.videoId}
          onClose={videoActions.handleClosePlayer}
          isOpen={videoActions.videoPlayer.isOpen}
          enableFrameAnalysis={videoActions.videoPlayer.enableFrameAnalysis}
          verificationStatus={videoActions.videoPlayer.verificationStatus}
          verifiedUserId={videoActions.videoPlayer.verifiedUserId}
          onVerificationComplete={videoActions.handleVerificationComplete}
          displayAspectRatio={videoActions.videoPlayer.displayAspectRatio}
        />
      ) : null}
    </Shell>
  );
}
