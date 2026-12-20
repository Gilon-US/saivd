"use client";

import {useEffect, useState, type CSSProperties} from "react";
import {isBrowserDisplayableOriginal} from "@/app/artists/_components/saivd-for-artists/OriginalSlotThumb";
import {imageOriginalDownloadUrl, imageStandardizedPreviewUrl} from "@/lib/image-verification-url";

type OriginalPreviewImageProps = {
  imageId: string;
  filename: string;
  contentType: string | null | undefined;
  conversionRevision?: string;
  alt: string;
  className?: string;
  style?: CSSProperties;
};

/**
 * Show the sRGB preview when the preview service can make one.
 * If that service is unavailable, show the stored original when the browser can display it.
 */
export function OriginalPreviewImage({
  imageId,
  filename,
  contentType,
  conversionRevision,
  alt,
  className,
  style,
}: OriginalPreviewImageProps) {
  const canFallback = isBrowserDisplayableOriginal(contentType, filename);
  const [phase, setPhase] = useState<"standardized" | "original" | "unavailable">("standardized");

  useEffect(() => {
    setPhase("standardized");
  }, [imageId, conversionRevision]);

  if (phase === "unavailable") {
    return (
      <div className={className} style={style} role="img" aria-label="Preview unavailable">
        Preview unavailable
      </div>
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
      alt={alt}
      className={className}
      style={style}
      loading="lazy"
      onError={() => {
        setPhase((prev) => (prev === "standardized" && canFallback ? "original" : "unavailable"));
      }}
    />
  );
}
