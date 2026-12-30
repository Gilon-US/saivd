"use client";

/**
 * Live "Bind a clip" flow at /artists/upload.
 * Uses useVideoUpload / useImageUpload unchanged — UI only around the existing pipeline.
 */

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import { useVideos } from "@/hooks/useVideos";
import { useImages } from "@/hooks/useImages";
import { useVideoUpload } from "@/hooks/useVideoUpload";
import { useImageUpload } from "@/hooks/useImageUpload";
import { generateVideoThumbnail } from "@/utils/videoThumbnail";
import {
  c2paStatusLabel,
  type C2paStatus,
  type LocationSource,
  type LocationVisibility,
} from "@/lib/media-provenance";
import styles from "../../ArtistRegister.module.css";
import { Shell, cx } from "../ui";
import { content } from "../content";
import { SendToLibraryControl } from "../SendToLibraryControl";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { displayFileName } from "@/lib/display-file-name";
import {
  dashMediaStatusMeta,
  imageDashStatus,
  videoDashStatus,
} from "../dashMediaStatus";
import {
  imageSendLibraryGate,
  videoSendLibraryGate,
} from "../sendLibraryGate";
import {
  buildProvenanceConfirmInput,
  inspectOriginalProvenance,
  requestDeviceLocation,
} from "../inspectOriginalProvenance";
import {
  CONTENT_CATEGORIES,
  isContentCategorySlug,
  type ContentCategorySlug,
} from "../contentCategories";

type Step = 1 | 2 | 3;
type MediaKind = "video" | "image";

type ReceiptState = {
  kind: MediaKind;
  id: string;
  filename: string;
  contentType: string;
  registeredAt: Date;
  extraSucceeded: number;
};

const STEP_LABELS = ["Choose a file", "Add details", "Bind"] as const;
const STORAGE_USAGE_UNREADABLE = "Storage usage could not be read";
/** Category, licensing, and reshare stay in the tree until those fields are saved. */
const SHOW_UNSAVED_BIND_FIELDS = false;

/** Friendly phase copy — maps hook phases without inventing pipeline steps. */
function registerPhaseMessage(
  kind: MediaKind | null,
  phase: string | null,
): string {
  if (!phase) return "Starting your Saivd record…";
  if (kind === "image") {
    switch (phase) {
      case "requesting-url":
        return "Opening a private slot for this still…";
      case "uploading":
        return "Locking in the exact pixels you'll publish…";
      case "confirming":
        return "Stamping your name and the time onto the record…";
      case "complete":
        return "Bound — watermarking your copy now…";
      case "error":
        return "Something went wrong while binding.";
      default:
        return "Saivd is binding this clip…";
    }
  }
  switch (phase) {
    case "preparing":
      return "Taking a first look at your clip…";
    case "requesting-url":
      return "Opening a private vault for this file…";
    case "uploading":
      return "Sending the exact file you'll publish…";
    case "confirming":
      return "Writing your name and the time onto the record…";
    case "complete":
      return "Bound — preparing your watermarked copy…";
    case "error":
      return "Something went wrong while binding.";
    default:
      return "Saivd is binding this clip…";
  }
}

/** Same defaults as MediaUploader when limits API is not called from artists UI. */
const LIMITS = {
  video: {
    maxSizeBytes: 500 * 1024 * 1024,
    allowedTypes: ["video/mp4", "video/quicktime", "video/x-msvideo", "video/webm"],
    maxBatchUpload: 5,
  },
  image: {
    maxSizeBytes: 10 * 1024 * 1024,
    allowedTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
    maxBatchUpload: 100,
  },
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function detectKind(file: File): MediaKind | null {
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("image/")) return "image";
  return null;
}

function acceptAttr(): string {
  return [...LIMITS.video.allowedTypes, ...LIMITS.image.allowedTypes].join(",");
}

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

function ReceiptStamp() {
  return (
    <svg
      className={styles.receiptStamp}
      viewBox="0 0 100 100"
      width="64"
      height="64"
      aria-hidden="true"
    >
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

function FileThumb({
  file,
  previewUrl,
}: {
  file: File;
  /** Shared preview from parent when this is the primary file (image blob or video poster). */
  previewUrl?: string | null;
}) {
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const isImage = file.type.startsWith("image/");
  const url = previewUrl || localUrl;

  useEffect(() => {
    if (previewUrl || !isImage) {
      setLocalUrl(null);
      return;
    }
    const next = URL.createObjectURL(file);
    setLocalUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file, isImage, previewUrl]);

  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className={styles.fileThumb} />;
  }
  return (
    <span className={cx(styles.fileThumb, styles.fileThumbStripes)} aria-hidden="true" />
  );
}

function BindSelectedPreview({
  file,
  previewUrl,
  mediaKind,
  extraCount,
}: {
  file: File | null;
  previewUrl: string | null;
  mediaKind: MediaKind | null;
  extraCount: number;
}) {
  if (!file || !mediaKind) return null;
  const typeLabel = mediaKind === "video" ? "Video" : "Image";
  return (
    <div className={styles.bindPreview} aria-label="Selected file">
      <div className={styles.bindPreviewFrame}>
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt="" className={styles.bindPreviewImg} />
        ) : (
          <span className={cx(styles.bindPreviewImg, styles.fileThumbStripes)} aria-hidden="true" />
        )}
      </div>
      <div className={styles.bindPreviewMeta}>
        <p className={styles.bindPreviewName}>{displayFileName(file.name)}</p>
        <p className={styles.bindPreviewType}>{typeLabel}</p>
        {extraCount > 0 ? (
          <p className={styles.bindPreviewExtra}>
            {`Plus ${extraCount} more file${extraCount === 1 ? "" : "s"} in this batch`}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export default function RegisterClipScreen() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const receiptTitleRef = useRef<HTMLHeadingElement>(null);

  const [step, setStep] = useState<Step>(1);
  const [files, setFiles] = useState<File[]>([]);
  const [mediaKind, setMediaKind] = useState<MediaKind | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  /**
   * Content category for Discover. UI-only until persistence is wired
   * (confirm/PATCH + videos/images.category). Keep as ContentCategorySlug | "".
   */
  const [category, setCategory] = useState<ContentCategorySlug | "">("");
  const [licensing, setLicensing] = useState(false);
  const [reshare, setReshare] = useState(true);
  const [rightsStated, setRightsStated] = useState(false);

  const [c2paStatus, setC2paStatus] = useState<C2paStatus>("none");
  const [c2paIssuer, setC2paIssuer] = useState<string | null>(null);
  const [c2paInspecting, setC2paInspecting] = useState(false);
  const [c2paError, setC2paError] = useState<string | null>(null);
  const [locationLat, setLocationLat] = useState<string>("");
  const [locationLng, setLocationLng] = useState<string>("");
  const [locationLabel, setLocationLabel] = useState("");
  const [locationVisibility, setLocationVisibility] =
    useState<LocationVisibility>("hidden");
  const [locationSource, setLocationSource] = useState<LocationSource | null>(null);
  const [deviceLocBusy, setDeviceLocBusy] = useState(false);
  /** Stable preview for steps 1–3: image object URL or video poster data URL. */
  const [bindPreviewUrl, setBindPreviewUrl] = useState<string | null>(null);
  const bindPreviewBlobRef = useRef<string | null>(null);

  const [registering, setRegistering] = useState(false);
  const [bindConfirmOpen, setBindConfirmOpen] = useState(false);
  const [bindSealAt, setBindSealAt] = useState<Date | null>(null);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const storageCheckFailed = registerError === STORAGE_USAGE_UNREADABLE;
  const [activeBatchId, setActiveBatchId] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptState | null>(null);

  const { videos, refreshSilently: refreshVideos } = useVideos({ limit: 50 });
  const { images, refreshSilently: refreshImages } = useImages({ limit: 50 });
  const { uploadVideos, uploads: videoUploads } = useVideoUpload();
  const { uploadImages, uploads: imageUploads } = useImageUpload();

  const activeBatch = useMemo(() => {
    if (!activeBatchId || !mediaKind) return [];
    const source = mediaKind === "video" ? videoUploads : imageUploads;
    return Object.values(source).filter((u) => u.batchId === activeBatchId);
  }, [activeBatchId, mediaKind, videoUploads, imageUploads]);

  const progress = useMemo(() => {
    if (!activeBatchId || !mediaKind) return null;
    if (activeBatch.length === 0) return 0;
    const sum = activeBatch.reduce((acc, u) => acc + (u.progress ?? 0), 0);
    return Math.round(sum / activeBatch.length);
  }, [activeBatchId, mediaKind, activeBatch]);

  const activePhase = useMemo(() => {
    if (activeBatch.length === 0) return null;
    // Prefer the least-advanced phase so copy matches what's running.
    const order = ["preparing", "requesting-url", "uploading", "confirming", "complete", "error"];
    let best: string | null = null;
    let bestIdx = Number.POSITIVE_INFINITY;
    for (const u of activeBatch) {
      const idx = order.indexOf(u.phase);
      if (idx >= 0 && idx < bestIdx) {
        bestIdx = idx;
        best = u.phase;
      }
    }
    return best;
  }, [activeBatch]);

  const progressStatus = registering
    ? registerPhaseMessage(mediaKind, activePhase)
    : null;

  useEffect(() => {
    if (!receipt) return;
    receiptTitleRef.current?.focus();
  }, [receipt]);

  // Build one preview for the primary file; reuse across steps 1–3; revoke blob URLs.
  useEffect(() => {
    const file = files[0] ?? null;
    let cancelled = false;

    const revokeBlob = () => {
      if (bindPreviewBlobRef.current) {
        URL.revokeObjectURL(bindPreviewBlobRef.current);
        bindPreviewBlobRef.current = null;
      }
    };

    if (!file) {
      revokeBlob();
      setBindPreviewUrl(null);
      return;
    }

    if (file.type.startsWith("image/")) {
      revokeBlob();
      const next = URL.createObjectURL(file);
      bindPreviewBlobRef.current = next;
      setBindPreviewUrl(next);
      return () => {
        cancelled = true;
        revokeBlob();
        setBindPreviewUrl(null);
      };
    }

    if (file.type.startsWith("video/")) {
      revokeBlob();
      setBindPreviewUrl(null);
      void generateVideoThumbnail(file, {width: 240, height: 240, quality: 0.75, seekTime: 0.1})
        .then((dataUrl) => {
          if (!cancelled) setBindPreviewUrl(dataUrl);
        })
        .catch(() => {
          if (!cancelled) setBindPreviewUrl(null);
        });
      return () => {
        cancelled = true;
      };
    }

    revokeBlob();
    setBindPreviewUrl(null);
    return;
  }, [files]);

  // Inspect ORIGINAL primary file when entering step 2.
  useEffect(() => {
    if (step !== 2 || files.length === 0) return;
    const file = files[0];
    let cancelled = false;
    setC2paInspecting(true);
    setC2paError(null);
    void inspectOriginalProvenance(file)
      .then((result) => {
        if (cancelled) return;
        setC2paStatus(result.c2paStatus);
        setC2paIssuer(result.c2paIssuer);
        setC2paError(result.error);
        if (result.detectedLocation) {
          setLocationLat(result.detectedLocation.lat.toFixed(6));
          setLocationLng(result.detectedLocation.lng.toFixed(6));
          setLocationSource(result.detectedLocation.source);
          // Keep visibility hidden by default — artist must opt in.
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setC2paStatus("none");
        setC2paError(err instanceof Error ? err.message : "Inspection failed");
      })
      .finally(() => {
        if (!cancelled) setC2paInspecting(false);
      });
    return () => {
      cancelled = true;
    };
  }, [step, files]);

  const applyFiles = (incoming: File[]) => {
    if (registering) return;
    setPickError(null);
    setRegisterError(null);

    if (incoming.length === 0) {
      setFiles([]);
      setMediaKind(null);
      return;
    }

    const kinds = incoming.map(detectKind);
    if (kinds.some((k) => k === null)) {
      setPickError("Unsupported file type. Please select video or image files only.");
      return;
    }
    const hasVideo = kinds.includes("video");
    const hasImage = kinds.includes("image");
    if (hasVideo && hasImage) {
      setPickError("Cannot mix videos and images in one upload. Select only videos or only images.");
      return;
    }

    const kind: MediaKind = hasVideo ? "video" : "image";
    const lim = LIMITS[kind];
    if (incoming.length > lim.maxBatchUpload) {
      setPickError(`Too many ${kind}s. Maximum is ${lim.maxBatchUpload} per batch.`);
      return;
    }
    for (const file of incoming) {
      if (file.size > lim.maxSizeBytes) {
        setPickError(
          `"${displayFileName(file.name)}" is too large. Maximum size for ${kind}s is ${Math.round(lim.maxSizeBytes / (1024 * 1024))} MB.`,
        );
        return;
      }
      if (!lim.allowedTypes.includes(file.type)) {
        setPickError(`"${displayFileName(file.name)}" is not an allowed ${kind} type.`);
        return;
      }
    }

    setFiles(incoming);
    setMediaKind(kind);
    // Reset provenance until step 2 re-inspects the new primary file.
    setC2paStatus("none");
    setC2paIssuer(null);
    setC2paError(null);
    setLocationLat("");
    setLocationLng("");
    setLocationLabel("");
    setLocationVisibility("hidden");
    setLocationSource(null);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    applyFiles(Array.from(e.dataTransfer.files ?? []));
  };

  const removeFile = (index: number) => {
    const next = files.filter((_, i) => i !== index);
    applyFiles(next);
  };

  const resetAll = () => {
    setStep(1);
    setFiles([]);
    setMediaKind(null);
    setPickError(null);
    setTitle("");
    setCaption("");
    setCategory("");
    setLicensing(false);
    setReshare(true);
    setRightsStated(false);
    setC2paStatus("none");
    setC2paIssuer(null);
    setC2paInspecting(false);
    setC2paError(null);
    setLocationLat("");
    setLocationLng("");
    setLocationLabel("");
    setLocationVisibility("hidden");
    setLocationSource(null);
    setDeviceLocBusy(false);
    if (bindPreviewBlobRef.current) {
      URL.revokeObjectURL(bindPreviewBlobRef.current);
      bindPreviewBlobRef.current = null;
    }
    setBindPreviewUrl(null);
    setRegistering(false);
    setBindConfirmOpen(false);
    setBindSealAt(null);
    setRegisterError(null);
    setActiveBatchId(null);
    setReceipt(null);
  };

  const parseCoord = (raw: string): number | null => {
    const n = Number.parseFloat(raw.trim());
    return Number.isFinite(n) ? n : null;
  };

  const applyDetectedLocation = (lat: number, lng: number, source: LocationSource) => {
    setLocationLat(lat.toFixed(6));
    setLocationLng(lng.toFixed(6));
    setLocationSource(source);
  };

  const fetchDeviceLocation = async () => {
    setDeviceLocBusy(true);
    try {
      const loc = await requestDeviceLocation();
      if (loc) applyDetectedLocation(loc.lat, loc.lng, "device");
    } finally {
      setDeviceLocBusy(false);
    }
  };

  const provenancePayload = () =>
    buildProvenanceConfirmInput({
      c2paStatus,
      c2paIssuer,
      locationLat: parseCoord(locationLat),
      locationLng: parseCoord(locationLng),
      locationLabel,
      locationVisibility,
      locationSource:
        locationSource ??
        (parseCoord(locationLat) !== null && parseCoord(locationLng) !== null
          ? "manual"
          : null),
    });

  const openBindConfirm = () => {
    if (!mediaKind || files.length === 0 || registering || !rightsStated) return;
    setBindSealAt(new Date());
    setBindConfirmOpen(true);
  };

  const runRegister = async () => {
    if (!mediaKind || files.length === 0 || registering || !rightsStated) return;
    setBindConfirmOpen(false);
    setRegistering(true);
    setRegisterError(null);
    const batchId =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `batch-${Date.now()}`;
    setActiveBatchId(batchId);

    try {
      if (mediaKind === "video") {
        const result = await uploadVideos(files, {
          maxBatch: LIMITS.video.maxBatchUpload,
          concurrency: 1,
          batchId,
          existingVideos: videos,
          silentToasts: true,
          title,
          caption,
          provenance: provenancePayload(),
        });
        if (result.succeeded.length === 0) {
          const failMsg =
            result.failed[0]?.error.message ||
            result.skipped[0]?.message ||
            "Upload failed.";
          setRegisterError(failMsg);
          return;
        }
        const first = result.succeeded[0];
        const id = first.id;
        if (!id) {
          setRegisterError("Upload finished but no item id was returned.");
          return;
        }
        // The confirm API returns the server-recorded upload_date as `uploadedAt`
        // (not declared on the shared UploadResult type, so read it defensively).
        const uploadedAt = (first as typeof first & { uploadedAt?: unknown }).uploadedAt;
        const recorded =
          typeof uploadedAt === "string" && !Number.isNaN(Date.parse(uploadedAt))
            ? new Date(uploadedAt)
            : new Date();
        setReceipt({
          kind: "video",
          id,
          filename: first.filename,
          contentType: files[0]?.type || "video",
          registeredAt: recorded,
          extraSucceeded: Math.max(0, result.succeeded.length - 1),
        });
        void refreshVideos();
        return;
      }

      const result = await uploadImages(files, {
        maxBatch: LIMITS.image.maxBatchUpload,
        concurrency: 2,
        batchId,
        silentToasts: true,
        title,
        caption,
        provenance: provenancePayload(),
      });
      if (result.succeeded.length === 0) {
        const failMsg =
          result.failed[0]?.error.message ||
          result.skipped[0]?.message ||
          "Upload failed.";
        setRegisterError(failMsg);
        return;
      }
      const first = result.succeeded[0];
      setReceipt({
        kind: "image",
        id: first.id,
        filename: first.filename,
        contentType: files[0]?.type || "image",
        registeredAt: first.createdAt ? new Date(first.createdAt) : new Date(),
        extraSucceeded: Math.max(0, result.succeeded.length - 1),
      });
      void refreshImages();
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      setRegisterError(err instanceof Error ? err.message : "An error occurred during upload");
    } finally {
      setRegistering(false);
      setActiveBatchId(null);
    }
  };

  const libraryVideo = receipt?.kind === "video" ? videos.find((v) => v.id === receipt.id) : null;
  const libraryImage = receipt?.kind === "image" ? images.find((img) => img.id === receipt.id) : null;

  const statusLabel = (() => {
    if (!receipt) return "Preparing";
    if (receipt.kind === "video") {
      if (!libraryVideo) return "Preparing";
      return dashMediaStatusMeta(videoDashStatus(libraryVideo)).label;
    }
    if (!libraryImage) return "Preparing";
    return dashMediaStatusMeta(imageDashStatus(libraryImage)).label;
  })();

  const receiptSendGate = (() => {
    if (!receipt) return "sealing" as const;
    if (receipt.kind === "video") {
      if (!libraryVideo) return "sealing" as const;
      return videoSendLibraryGate(libraryVideo);
    }
    if (!libraryImage) return "sealing" as const;
    return imageSendLibraryGate(libraryImage);
  })();

  // Keep the receipt status current while sealing so Send to Library can appear when done.
  useEffect(() => {
    if (!receipt || receiptSendGate !== "sealing") return;
    const tick = () => {
      if (receipt.kind === "video") void refreshVideos();
      else void refreshImages();
    };
    tick();
    const id = window.setInterval(tick, 3000);
    return () => window.clearInterval(id);
  }, [receipt, receiptSendGate, refreshVideos, refreshImages]);

  const typeLabel = mediaKind === "video" ? "Video" : mediaKind === "image" ? "Image" : "—";
  const kindWord = mediaKind === "image" ? "image" : "video";
  const primaryFile = files[0] ?? null;
  const sizeLabel =
    files.length === 1
      ? formatFileSize(files[0].size)
      : files.length > 1
        ? `${files.length} files · ${formatFileSize(files.reduce((a, f) => a + f.size, 0))}`
        : "—";

  if (receipt) {
    return (
      <Shell showMockBanner={false}>
        <div className={styles.page}>
          <header className={styles.receiptHead}>
            <div className={styles.container}>
              <div className={styles.narrow}>
                <ReceiptStamp />
                <p className={styles.eyebrow}>Registration receipt</p>
                <h1 className={styles.title} ref={receiptTitleRef} tabIndex={-1}>
                  It&apos;s bound.
                </h1>
                <p className={styles.lede}>
                  {`Registered by you on ${formatRegisteredLine(receipt.registeredAt)}.`}
                </p>
              </div>
            </div>
          </header>

          <div className={styles.receiptBody}>
            <div className={cx(styles.container, styles.narrow, styles.panel)}>
              <p className={styles.receiptFile}>{displayFileName(receipt.filename)}</p>
              {receipt.extraSucceeded > 0 ? (
                <p className={styles.note}>
                  {`Plus ${receipt.extraSucceeded} more file${receipt.extraSucceeded === 1 ? "" : "s"} registered — see your dashboard.`}
                </p>
              ) : null}

              <ul className={styles.records}>
                {(
                  [
                    ["File", displayFileName(receipt.filename)],
                    ["Type", receipt.kind === "video" ? "Video" : "Image"],
                    ["Registered", formatRegisteredLine(receipt.registeredAt)],
                    ["Status", statusLabel],
                  ] as const
                ).map(([label, value]) => (
                  <li key={label} className={styles.recordRow}>
                    <span className={styles.recordLabel}>{label}</span>
                    <span className={styles.recordValue}>{value}</span>
                  </li>
                ))}
              </ul>

              <p className={styles.note}>
                Keep the file you registered. Saivd checks are exact, so an edited or re-encoded
                copy won&apos;t match this record.
              </p>

              <div className={styles.shareBlock}>
                <p className={styles.shareTitle}>Share it</p>
                <SendToLibraryControl
                  mediaKind={receipt.kind}
                  mediaId={receipt.id}
                  filename={receipt.filename}
                  buttonClassName={cx(styles.btn, styles.btnPrimary)}
                  gate={receiptSendGate}
                />
              </div>

              <div className={styles.actions}>
                <Link href="/artists/dashboard" className={cx(styles.btn, styles.btnOutline)}>
                  Go to Studio
                </Link>
                {receipt.id ? (
                  <Link
                    href={`/artists/work/${receipt.kind}/${receipt.id}`}
                    className={cx(styles.btn, styles.btnOutline)}
                  >
                    View work page
                  </Link>
                ) : null}
                <button type="button" className={cx(styles.btn, styles.btnOutline)} onClick={resetAll}>
                  {receipt.kind === "image" ? "Bind another image" : "Bind another video"}
                </button>
              </div>
            </div>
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
            <p className={styles.eyebrow}>Bind your work</p>
            <h1 className={styles.title}>Bind it before you post it.</h1>
            <p className={styles.lede}>Your name and the date, locked to this exact file.</p>
          </div>
        </header>

        <div className={styles.body}>
          <div className={cx(styles.container, styles.narrow)}>
            <ol className={styles.steps} aria-label="Binding steps">
              {STEP_LABELS.map((label, i) => {
                const n = (i + 1) as Step;
                const current = step === n;
                const done = step > n;
                return (
                  <li
                    key={label}
                    className={cx(
                      styles.step,
                      current && styles.stepCurrent,
                      done && styles.stepDone,
                    )}
                    aria-current={current ? "step" : undefined}
                  >
                    <span className={styles.stepNum}>{String(n).padStart(2, "0")}</span>
                    <span className={styles.stepLabel}>{label}</span>
                  </li>
                );
              })}
            </ol>

            <div className={styles.panel}>
              {step === 1 ? (
                <>
                  <div
                    className={cx(styles.drop, dragOver && styles.dropOver)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={onDrop}
                  >
                    <p className={styles.dropTitle}>Drop a video or still image here</p>
                    <p className={styles.dropHint}>
                      Bind the exact file you&apos;ll publish. An edited or re-encoded version
                      won&apos;t match the record.
                    </p>
                    <button
                      type="button"
                      className={cx(styles.btn, styles.btnOutline)}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Choose a file
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={acceptAttr()}
                      multiple
                      className={styles.visuallyHidden}
                      onChange={(e) => {
                        applyFiles(Array.from(e.target.files ?? []));
                        e.target.value = "";
                      }}
                    />
                  </div>

                  {files.length > 0 ? (
                    <ul className={styles.fileList}>
                      {files.map((file, index) => (
                        <li key={`${file.name}-${file.size}-${index}`} className={styles.fileRow}>
                          <FileThumb
                            file={file}
                            previewUrl={index === 0 ? bindPreviewUrl : null}
                          />
                          <div className={styles.fileMeta}>
                            <p className={styles.fileName}>{displayFileName(file.name)}</p>
                            <p className={styles.fileSize}>{formatFileSize(file.size)}</p>
                          </div>
                          <button
                            type="button"
                            className={styles.textBtn}
                            onClick={() => removeFile(index)}
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {pickError ? <p className={styles.errorBox}>{pickError}</p> : null}

                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={cx(styles.btn, styles.btnPrimary)}
                      disabled={files.length === 0}
                      onClick={() => setStep(2)}
                    >
                      Continue
                    </button>
                  </div>
                </>
              ) : null}

              {step === 2 ? (
                <>
                  <BindSelectedPreview
                    file={primaryFile}
                    previewUrl={bindPreviewUrl}
                    mediaKind={mediaKind}
                    extraCount={Math.max(0, files.length - 1)}
                  />
                  <div className={styles.tintCard}>
                    <label className={styles.field} htmlFor="bind-title">
                      <span className={styles.fieldLabel}>{content.register.fieldTitle}</span>
                      <span className={styles.fieldHint}>
                        Shown on your dashboard, work page, and profile. Leave blank to use the
                        file name.
                      </span>
                      <input
                        id="bind-title"
                        className={styles.input}
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        autoComplete="off"
                        maxLength={200}
                      />
                    </label>
                    <label className={styles.field} htmlFor="bind-caption">
                      <span className={styles.fieldLabel}>Caption</span>
                      <span className={styles.fieldHint}>Optional. Shown on the work page.</span>
                      <textarea
                        id="bind-caption"
                        className={styles.input}
                        rows={3}
                        value={caption}
                        onChange={(e) => setCaption(e.target.value)}
                        maxLength={2000}
                      />
                    </label>
                    {SHOW_UNSAVED_BIND_FIELDS ? (
                    <label className={styles.field} htmlFor="bind-category">
                      <span className={styles.fieldLabel}>{content.register.fieldCategory}</span>
                      <span className={styles.fieldHint}>
                        {content.register.fieldCategoryHint}
                      </span>
                      <select
                        id="bind-category"
                        className={styles.select}
                        value={category}
                        onChange={(e) => {
                          const next = e.target.value;
                          setCategory(isContentCategorySlug(next) ? next : "");
                        }}
                      >
                        <option value="">
                          {content.register.fieldCategoryPlaceholder}
                        </option>
                        {CONTENT_CATEGORIES.map((cat) => (
                          <option key={cat.slug} value={cat.slug}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    ) : null}

                    <div className={styles.field}>
                      <p className={styles.sectionTitle}>Content Credentials (C2PA)</p>
                      <p className={styles.sectionHint}>
                        Read from the original file you chose — separate from Saivd watermark
                        status after binding.
                      </p>
                      <div className={styles.statusRow}>
                        {c2paInspecting ? (
                          <span className={styles.statusPill}>Checking…</span>
                        ) : (
                          <span
                            className={cx(
                              styles.statusPill,
                              c2paStatus === "valid" && styles.statusPillValid,
                              c2paStatus === "tampered" && styles.statusPillTampered,
                              c2paStatus === "found" && styles.statusPillFound,
                              c2paStatus === "none" && styles.statusPillNone,
                            )}
                          >
                            {c2paStatusLabel(c2paStatus)}
                          </span>
                        )}
                        {c2paIssuer ? (
                          <span className={styles.fieldHint}>Issuer: {c2paIssuer}</span>
                        ) : null}
                      </div>
                      {c2paError ? (
                        <p className={styles.fieldHint}>
                          Could not fully inspect credentials ({c2paError}). You can still bind.
                        </p>
                      ) : null}
                    </div>

                    <div className={styles.field}>
                      <p className={styles.sectionTitle}>Location</p>
                      <p className={styles.sectionHint}>
                        From Content Credentials / EXIF when present. Hidden from public by
                        default — choose city or exact only if you want to opt in later.
                      </p>
                      <div className={styles.coordGrid}>
                        <label className={styles.field} htmlFor="bind-lat">
                          <span className={styles.fieldLabel}>Latitude</span>
                          <input
                            id="bind-lat"
                            className={styles.input}
                            type="text"
                            inputMode="decimal"
                            value={locationLat}
                            onChange={(e) => {
                              setLocationLat(e.target.value);
                              setLocationSource((prev) =>
                                prev === "c2pa" || prev === "exif" || prev === "device"
                                  ? "manual"
                                  : prev ?? "manual",
                              );
                            }}
                            autoComplete="off"
                            placeholder="e.g. 34.0522"
                          />
                        </label>
                        <label className={styles.field} htmlFor="bind-lng">
                          <span className={styles.fieldLabel}>Longitude</span>
                          <input
                            id="bind-lng"
                            className={styles.input}
                            type="text"
                            inputMode="decimal"
                            value={locationLng}
                            onChange={(e) => {
                              setLocationLng(e.target.value);
                              setLocationSource((prev) =>
                                prev === "c2pa" || prev === "exif" || prev === "device"
                                  ? "manual"
                                  : prev ?? "manual",
                              );
                            }}
                            autoComplete="off"
                            placeholder="e.g. -118.2437"
                          />
                        </label>
                      </div>
                      <label className={styles.field} htmlFor="bind-place">
                        <span className={styles.fieldLabel}>Place label</span>
                        <span className={styles.fieldHint}>
                          Optional. Your wording (city, venue, neighborhood).
                        </span>
                        <input
                          id="bind-place"
                          className={styles.input}
                          type="text"
                          value={locationLabel}
                          onChange={(e) => setLocationLabel(e.target.value)}
                          autoComplete="off"
                          maxLength={200}
                          placeholder="e.g. Downtown Los Angeles"
                        />
                      </label>
                      <label className={styles.field} htmlFor="bind-loc-vis">
                        <span className={styles.fieldLabel}>Public visibility</span>
                        <span className={styles.fieldHint}>
                          Nothing public until you opt in.
                        </span>
                        <select
                          id="bind-loc-vis"
                          className={styles.select}
                          value={locationVisibility}
                          onChange={(e) =>
                            setLocationVisibility(e.target.value as LocationVisibility)
                          }
                        >
                          <option value="hidden">Hidden (default)</option>
                          <option value="city">City only (opt-in)</option>
                          <option value="exact">Exact coordinates (opt-in)</option>
                        </select>
                      </label>
                      <div className={styles.inlineActions}>
                        <button
                          type="button"
                          className={cx(styles.btn, styles.btnOutline)}
                          disabled={deviceLocBusy}
                          onClick={() => {
                            void fetchDeviceLocation();
                          }}
                        >
                          {deviceLocBusy ? "Getting location…" : "Use device location"}
                        </button>
                        {(locationLat || locationLng) && (
                          <button
                            type="button"
                            className={styles.textBtn}
                            onClick={() => {
                              setLocationLat("");
                              setLocationLng("");
                              setLocationSource(null);
                            }}
                          >
                            Clear coordinates
                          </button>
                        )}
                      </div>
                      {locationSource ? (
                        <p className={styles.fieldHint}>Source: {locationSource}</p>
                      ) : null}
                    </div>

                    {SHOW_UNSAVED_BIND_FIELDS ? (
                    <>
                    <label className={styles.checkRow}>
                      <input
                        type="checkbox"
                        checked={licensing}
                        onChange={(e) => setLicensing(e.target.checked)}
                      />
                      <span>
                        <span className={styles.checkLabel}>Offer this clip for licensing</span>
                        <span className={styles.checkHint}>
                          Optional. Leave it off to just bind it and share. If it&apos;s on, Pro and
                          Enterprise accounts can request a license, and nothing is charged until
                          you accept.
                        </span>
                      </span>
                    </label>
                    <label className={styles.checkRow}>
                      <input
                        type="checkbox"
                        checked={reshare}
                        onChange={(e) => setReshare(e.target.checked)}
                      />
                      <span>
                        <span className={styles.checkLabel}>Let members reshare this clip</span>
                        <span className={styles.checkHint}>
                          ID-checked members can add it to their page. It stays linked to your
                          record, with your name on it.
                        </span>
                      </span>
                    </label>
                    </>
                    ) : null}
                  </div>
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={cx(styles.btn, styles.btnOutline)}
                      onClick={() => setStep(1)}
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      className={cx(styles.btn, styles.btnPrimary)}
                      onClick={() => setStep(3)}
                    >
                      Continue
                    </button>
                  </div>
                </>
              ) : null}

              {step === 3 ? (
                <>
                  <h2 className={styles.h2}>Check it, then bind</h2>
                  <BindSelectedPreview
                    file={primaryFile}
                    previewUrl={bindPreviewUrl}
                    mediaKind={mediaKind}
                    extraCount={Math.max(0, files.length - 1)}
                  />
                  <ul className={styles.records}>
                    {(
                      [
                        ["File", primaryFile?.name ?? "—"],
                        ["Title", title.trim() || "—"],
                        ["Caption", caption.trim() || "—"],
                        ["C2PA (original)", c2paStatusLabel(c2paStatus)],
                        [
                          "Location",
                          locationLabel.trim() ||
                            (locationLat && locationLng
                              ? `${locationLat}, ${locationLng}`
                              : "—"),
                        ],
                        ["Location visibility", locationVisibility],
                        ["Size", sizeLabel],
                        ["Type", typeLabel],
                        ...(SHOW_UNSAVED_BIND_FIELDS
                          ? ([
                              ["License requests", licensing ? "On" : "Off"],
                              ["Reshares", reshare ? "On" : "Off"],
                            ] as const)
                          : []),
                      ] as const
                    ).map(([label, value]) => (
                      <li key={label} className={styles.recordRow}>
                        <span className={styles.recordLabel}>{label}</span>
                        <span className={styles.recordValue}>{value}</span>
                      </li>
                    ))}
                  </ul>
                  <p className={styles.note}>
                    Binding adds a record of your account, this file and the time. It can&apos;t
                    be changed later, so check the file first.
                  </p>
                  <div className={styles.tintCard}>
                    <label className={styles.checkRow}>
                      <input
                        type="checkbox"
                        checked={rightsStated}
                        onChange={(e) => setRightsStated(e.target.checked)}
                      />
                      <span>
                        <span className={styles.checkLabel}>
                          I hold the rights to this {kindWord}, or I have permission from whoever does to
                          bind it here.
                        </span>
                      </span>
                    </label>
                  </div>
                  {!rightsStated ? (
                    <p className={styles.note}>Tick the statement to bind.</p>
                  ) : null}

                  {registering && progress !== null ? (
                    <div className={styles.progressWrap}>
                      {progressStatus ? (
                        <p className={styles.progressStatus} aria-live="polite">
                          {progressStatus}
                        </p>
                      ) : null}
                      <div
                        className={styles.progressTrack}
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={progress}
                        aria-label={progressStatus ?? "Binding progress"}
                      >
                        <div className={styles.progressBar} style={{ width: `${progress}%` }} />
                      </div>
                      <p className={styles.progressPct}>{`${progress}%`}</p>
                    </div>
                  ) : null}

                  {storageCheckFailed ? (
                    <>
                      <p className={styles.errorBox}>{content.register.storageCheckFailed}</p>
                      <div className={styles.actions}>
                        <button
                          type="button"
                          className={cx(styles.btn, styles.btnOutline)}
                          disabled={registering}
                          onClick={() => {
                            void runRegister();
                          }}
                        >
                          {content.register.storageCheckRetry}
                        </button>
                      </div>
                    </>
                  ) : registerError ? (
                    <p className={styles.errorBox}>{registerError}</p>
                  ) : null}

                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={cx(styles.btn, styles.btnOutline)}
                      onClick={() => setStep(2)}
                      disabled={registering}
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      className={cx(styles.btn, styles.btnPrimary)}
                      disabled={!rightsStated || registering || storageCheckFailed}
                      onClick={openBindConfirm}
                    >
                      {registering ? "Binding…" : `Bind this ${kindWord}`}
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>
      <AlertDialog
        open={bindConfirmOpen}
        onOpenChange={(open) => {
          if (!registering) setBindConfirmOpen(open);
        }}
      >
        <AlertDialogContent className={styles.bindConfirm}>
          <AlertDialogHeader>
            <AlertDialogTitle className={styles.bindConfirmTitle}>
              {content.register.bindConfirmTitle}
            </AlertDialogTitle>
            <AlertDialogDescription className={styles.bindConfirmBody}>
              {content.register.bindConfirmBody}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <dl className={styles.bindConfirmList}>
            {(
              [
                ["Title", title.trim() || "None"],
                ["Caption", caption.trim() || "None"],
                [
                  "Location",
                  locationLabel.trim() ||
                    (locationLat && locationLng ? `${locationLat}, ${locationLng}` : "None"),
                ],
                ["Date", bindSealAt ? formatRegisteredLine(bindSealAt) : "None"],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className={styles.bindConfirmRow}>
                <dt className={styles.bindConfirmLabel}>{label}</dt>
                <dd className={styles.bindConfirmValue}>{value}</dd>
              </div>
            ))}
          </dl>
          <AlertDialogFooter className={styles.bindConfirmFooter}>
            <AlertDialogCancel className={cx(styles.btn, styles.btnOutline, styles.bindConfirmCancel)}>
              {content.register.bindConfirmBack}
            </AlertDialogCancel>
            <AlertDialogAction
              className={cx(styles.btn, styles.btnPrimary, styles.bindConfirmAction)}
              onClick={(event) => {
                event.preventDefault();
                void runRegister();
              }}
            >
              {content.register.bindConfirmAction}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Shell>
  );
}
