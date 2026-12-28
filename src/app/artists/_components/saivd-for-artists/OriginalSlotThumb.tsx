"use client";

import { useEffect, useState, type CSSProperties, type SyntheticEvent } from "react";
import styles from "./pilot.module.css";
import {
  imageOriginalDownloadUrl,
  imageStandardizedPreviewUrl,
} from "@/lib/image-verification-url";
import { displayFileName } from "@/lib/display-file-name";

const BROWSER_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const BROWSER_IMAGE_EXTS = new Set(["jpg", "jpeg", "png", "webp", "gif"]);

/** JPEG / PNG / WebP / GIF only — HEIC, TIFF, RAW stay as "Preview unavailable". */
export function isBrowserDisplayableOriginal(
  contentType: string | null | undefined,
  filename: string,
): boolean {
  const mime = (contentType || "").toLowerCase().split(";")[0]?.trim() ?? "";
  if (mime && BROWSER_IMAGE_TYPES.has(mime)) return true;
  const ext = filename.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
  return BROWSER_IMAGE_EXTS.has(ext);
}

type OriginalSlotThumbProps = {
  imageId: string;
  filename: string;
  contentType: string | null | undefined;
  hasOriginal: boolean;
  conversionRevision?: string;
  imgStyle?: CSSProperties;
  onImgLoad?: (e: SyntheticEvent<HTMLImageElement>) => void;
};

type Phase = "standardized" | "original" | "unavailable" | "empty";

/**
 * Artists dashboard Original slot only: try standardized-preview first;
 * on failure, fall back to /api/images/{id}/original when the browser can show it.
 */
export function OriginalSlotThumb({
  imageId,
  filename,
  contentType,
  hasOriginal,
  conversionRevision,
  imgStyle,
  onImgLoad,
}: OriginalSlotThumbProps) {
  const canFallback = isBrowserDisplayableOriginal(contentType, filename);
  const [phase, setPhase] = useState<Phase>(hasOriginal ? "standardized" : "empty");

  useEffect(() => {
    setPhase(hasOriginal ? "standardized" : "empty");
  }, [hasOriginal, imageId, conversionRevision]);

  if (phase === "empty") {
    return <span className={styles.dashThumbEmpty}>No preview</span>;
  }

  if (phase === "unavailable") {
    return (
      <span className={styles.dashThumbEmpty} role="img" aria-label="Preview unavailable">
        Preview unavailable
      </span>
    );
  }

  const src =
    phase === "original"
      ? imageOriginalDownloadUrl(imageId)
      : imageStandardizedPreviewUrl(imageId, conversionRevision);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={`${imageId}-${phase}`}
      src={src}
      alt={`${displayFileName(filename)} — Original`}
      className={styles.dashThumbImg}
      style={imgStyle}
      loading="lazy"
      decoding="async"
      data-preview-managed="1"
      onLoad={onImgLoad}
      onError={() => {
        setPhase((prev) => {
          if (prev === "standardized" && canFallback) return "original";
          return "unavailable";
        });
      }}
    />
  );
}
