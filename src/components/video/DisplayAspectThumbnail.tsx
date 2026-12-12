"use client";

import {useState} from "react";
import {watermarkedPlaybackScaleX} from "@/lib/video-display-aspect";

type DisplayAspectThumbnailProps = {
  src: string;
  alt: string;
  className?: string;
  /** Stored upload SAR/display aspect; corrects legacy coded-pixel JPEGs via CSS scaleX. */
  sourceDisplayAspect?: number | null;
};

/**
 * Preview thumb that applies playback-equivalent horizontal scale for existing
 * (pre-bake) thumbnails. Newly baked thumbs already match display AR → scaleX ≈ 1.
 */
export function DisplayAspectThumbnail({
  src,
  alt,
  className = "object-contain w-full h-full",
  sourceDisplayAspect,
}: DisplayAspectThumbnailProps) {
  const [scaleX, setScaleX] = useState(1);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={className}
      style={
        scaleX !== 1
          ? {transform: `scaleX(${scaleX})`, transformOrigin: "center"}
          : undefined
      }
      onLoad={(e) => {
        const img = e.currentTarget;
        if (
          typeof sourceDisplayAspect !== "number" ||
          !(sourceDisplayAspect > 0) ||
          img.naturalWidth <= 0 ||
          img.naturalHeight <= 0
        ) {
          setScaleX(1);
          return;
        }
        setScaleX(
          watermarkedPlaybackScaleX(img.naturalWidth, img.naturalHeight, sourceDisplayAspect),
        );
      }}
    />
  );
}
