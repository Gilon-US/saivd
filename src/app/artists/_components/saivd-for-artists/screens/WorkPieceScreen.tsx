"use client";

/**
 * Signed-in owner work page for one video or image.
 * Data from useVideos / useImages; playback via useVideoActions + VideoPlayer;
 * images via same-origin processed URL used by the dashboard viewer.
 */

import Link from "next/link";
import { useMemo, useState } from "react";
import { VideoPlayer } from "@/components/video/VideoPlayer";
import { useProfile } from "@/contexts/ProfileContext";
import { useImages, type ImageRecord } from "@/hooks/useImages";
import { useImageCardActions } from "@/hooks/useImageActions";
import { useVideoActions } from "@/hooks/useVideoActions";
import { useVideos } from "@/hooks/useVideos";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";
import { imageProcessedVerificationUrl } from "@/lib/image-verification-url";
import { getPublicWatchUrl } from "@/lib/public-media-urls";
import styles from "../../ArtistWork.module.css";
import {
  dashMediaStatusMeta,
  imageDashStatus,
  videoDashStatus,
} from "../dashMediaStatus";
import { hasWatermarkedCopy } from "../dashLibraryUtils";
import { Shell, cx } from "../ui";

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
  const month = get("month");
  const day = get("day");
  const year = get("year");
  const hour = get("hour");
  const minute = get("minute");
  const dayPeriod = get("dayPeriod");
  const tz = get("timeZoneName");
  const time = dayPeriod ? `${hour}:${minute} ${dayPeriod}` : `${hour}:${minute}`;
  return `${month} ${day}, ${year} at ${time} ${tz}`.replace(/\s+/g, " ").trim();
}

function StampIcon() {
  return (
    <svg viewBox="0 0 100 100" width="16" height="16" aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill="#C9EA6E" />
      <path
        d="M27 52l15 15 32-34"
        fill="none"
        stroke="#0F2E3F"
        strokeWidth="13"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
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

  const [copied, setCopied] = useState(false);
  const [licenseOpen, setLicenseOpen] = useState(false);

  const loading = kind === "video" ? videosLoading : imagesLoading;
  const found = kind === "video" ? Boolean(video) : Boolean(image);

  const filename = video?.filename ?? image?.filename ?? "";
  const createdRaw = video?.upload_date ?? image?.created_at ?? null;
  const createdAt = createdRaw ? new Date(createdRaw) : null;
  const registeredLine = createdAt ? formatRegisteredLine(createdAt) : null;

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

  const onProfile = Boolean(video?.show_on_profile ?? image?.show_on_profile ?? false);

  const shareUrl = found ? getPublicWatchUrl(kind, id) : "";

  const videoThumb =
    video &&
    (video.processed_thumbnail_url ||
      video.preview_thumbnail_data ||
      (video.original_thumbnail_url &&
      !video.original_thumbnail_url.includes("placeholder-video-thumbnail")
        ? video.original_thumbnail_url
        : null));

  const imageSrc = image && ready ? imageProcessedVerificationUrl(image.id) : null;

  const moreItems = useMemo(() => {
    type MoreItem = {
      kind: WorkKind;
      id: string;
      filename: string;
      date: string;
      thumb: string | null;
    };
    const items: MoreItem[] = [];
    for (const v of videos) {
      if (kind === "video" && v.id === id) continue;
      items.push({
        kind: "video",
        id: v.id,
        filename: v.filename,
        date: v.upload_date,
        thumb:
          v.processed_thumbnail_url ||
          v.preview_thumbnail_data ||
          (v.original_thumbnail_url &&
          !v.original_thumbnail_url.includes("placeholder-video-thumbnail")
            ? v.original_thumbnail_url
            : null),
      });
    }
    for (const img of images) {
      if (kind === "image" && img.id === id) continue;
      items.push({
        kind: "image",
        id: img.id,
        filename: img.filename,
        date: img.created_at,
        thumb: hasWatermarkedCopy(img) ? imageProcessedVerificationUrl(img.id) : null,
      });
    }
    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  }, [videos, images, kind, id]);

  const copyLink = async () => {
    if (!shareUrl) return;
    try {
      await copyTextToClipboard(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const playVideo = () => {
    if (!video || !ready) return;
    void videoActions.handleVideoClick(video, "watermarked");
  };

  const download = () => {
    if (!ready) return;
    if (video) void videoActions.handleDownloadEnvelope(video, "watermarked");
    if (image) void imageActions.handleDownloadEnvelope("watermarked");
  };

  if (!loading && !found) {
    return (
      <Shell showMockBanner={false}>
        <div className={styles.page}>
          <div className={cx(styles.container, styles.notFound)}>
            <p>We couldn&apos;t find this piece.</p>
            <Link href="/artists/dashboard" className={cx(styles.btn, styles.btnOutline)}>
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
        <header className={styles.head}>
          <div className={styles.container}>
            <nav className={styles.crumb} aria-label="Breadcrumb">
              <Link href="/artists/dashboard">Dashboard</Link>
              <span className={styles.crumbSep} aria-hidden="true">
                /
              </span>
              <span className={styles.crumbCurrent}>{filename || "…"}</span>
            </nav>
            <h1 className={styles.title}>{loading ? "Loading…" : filename}</h1>
            {registeredLine ? (
              <p className={styles.regLine}>
                <StampIcon />
                <span>{`Registered by ${artistName} on ${registeredLine}`}</span>
              </p>
            ) : null}
          </div>
        </header>

        <div className={styles.body}>
          <div className={cx(styles.container, styles.layout)}>
            <div className={styles.stageCol}>
              <div className={styles.stage}>
                {loading ? (
                  <div className={styles.stagePlaceholder}>Loading…</div>
                ) : !ready ? (
                  <div className={styles.stagePlaceholder}>
                    <span>{statusLabel}</span>
                  </div>
                ) : kind === "image" && imageSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={imageSrc} alt={filename} className={styles.stageMedia} />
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
                      aria-label={`Play ${filename}`}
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

              <div className={styles.actions}>
                <button
                  type="button"
                  className={cx(styles.btn, styles.btnOutline)}
                  onClick={() => void copyLink()}
                  disabled={!found}
                >
                  {copied ? "Copied" : "Copy link"}
                </button>
                {ready ? (
                  <button
                    type="button"
                    className={cx(styles.btn, styles.btnOutline)}
                    onClick={download}
                  >
                    Download
                  </button>
                ) : null}
              </div>

              {moreItems.length > 0 ? (
                <section className={styles.moreSection} aria-label="More of your work">
                  <h2 className={styles.moreTitle}>More of your work</h2>
                  <ul className={styles.moreGrid}>
                    {moreItems.map((item) => (
                      <li key={`${item.kind}-${item.id}`}>
                        <Link
                          href={workPageHref(item.kind, item.id)}
                          className={styles.moreCard}
                        >
                          <span className={styles.moreThumbWrap}>
                            {item.thumb ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.thumb}
                                alt={item.filename}
                                className={styles.moreThumb}
                              />
                            ) : (
                              <span className={styles.moreThumbEmpty} aria-hidden="true" />
                            )}
                          </span>
                          <p className={styles.moreName}>{item.filename}</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>

            <aside className={styles.record}>
              <p className={styles.eyebrow}>Registration record</p>
              <dl className={styles.records}>
                {(
                  [
                    ["Registered by", artistName],
                    ["Registered on", registeredLine ?? "—"],
                    ["File", filename || "—"],
                    ["Type", kind === "video" ? "Video" : "Image"],
                    ["Status", statusLabel],
                    ["On profile", onProfile ? "Yes" : "No"],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className={styles.recordRow}>
                    <dt className={styles.recordLabel}>{label}</dt>
                    <dd className={styles.recordValue}>{value}</dd>
                  </div>
                ))}
              </dl>
              <p className={styles.note}>
                This record shows who registered this exact file, and when. An edited or
                re-encoded copy won&apos;t match it.
              </p>
              <Link href="/artists/profile" className={styles.profileLink}>
                See your profile
              </Link>
              <hr className={styles.divider} />
              <button
                type="button"
                className={cx(styles.btn, styles.btnOutline, styles.btnBlock)}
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
                    License requests aren&apos;t open yet. When they are, visitors will be able
                    to ask to license this piece from here, and nothing is charged until you
                    accept.
                  </p>
                  <p className={styles.previewNote}>Preview: licensing isn&apos;t live yet.</p>
                  <button
                    type="button"
                    className={styles.textBtn}
                    onClick={() => setLicenseOpen(false)}
                  >
                    Close
                  </button>
                </div>
              ) : null}
            </aside>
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
