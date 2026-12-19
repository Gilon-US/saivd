import { useState, type CSSProperties, type SyntheticEvent } from "react";

export type ThumbKind = "watermarked" | "original";

export const DEFAULT_THUMB_ASPECT = 16 / 9;

/** Positive finite aspect (width / height), otherwise the fallback. */
export function positiveAspect(
  value: number | null | undefined,
  fallback = DEFAULT_THUMB_ASPECT,
): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

/** Aspect from pixel size, otherwise the fallback. */
export function aspectFromDimensions(
  width: number | null | undefined,
  height: number | null | undefined,
  fallback = DEFAULT_THUMB_ASPECT,
): number {
  return knownAspectFromDimensions(width, height) ?? fallback;
}

/** Stored pixel aspect, or null when the record has no usable size. */
export function knownAspectFromDimensions(
  width: number | null | undefined,
  height: number | null | undefined,
): number | null {
  if (
    width != null &&
    height != null &&
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width > 0 &&
    height > 0
  ) {
    return width / height;
  }
  return null;
}

/** Stored display aspect, or null when the record has none. */
export function knownAspect(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

export function thumbAspectStyle(aspect: number): CSSProperties {
  return { ["--dash-thumb-ar" as string]: String(positiveAspect(aspect)) };
}

/** Use stored dimensions when present; otherwise adopt the loaded preview size. */
export function useThumbAspect(knownAspectValue: number | null | undefined) {
  const known = knownAspect(knownAspectValue);
  const [measured, setMeasured] = useState<number | null>(null);
  const aspect = known ?? measured ?? DEFAULT_THUMB_ASPECT;
  const onImgLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    if (known != null) return;
    const img = e.currentTarget;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      setMeasured(img.naturalWidth / img.naturalHeight);
    }
  };
  return { aspect, onImgLoad, style: thumbAspectStyle(aspect) };
}

const WM_MAX_HEIGHT = 520;
const ORIG_WIDTH = 140;
const ORIG_MAX_HEIGHT = 180;

/** CSS box for a media thumb that keeps real proportions without cropping. */
export function thumbBoxStyle(
  width: number | null | undefined,
  height: number | null | undefined,
  kind: ThumbKind,
  fallbackAspect = "16 / 9",
): CSSProperties {
  const w = width != null && Number.isFinite(width) && width > 0 ? width : null;
  const h = height != null && Number.isFinite(height) && height > 0 ? height : null;
  const ar = w && h ? w / h : null;

  if (kind === "watermarked") {
    // Definite width (not percentage-only) so .dashWmFrame can max-content shrink-wrap
    // the thumb; maxWidth: 100% still clamps to the grid column on narrow viewports.
    if (ar && w && h) {
      return {
        aspectRatio: `${w} / ${h}`,
        width: `calc(${WM_MAX_HEIGHT}px * ${ar})`,
        maxWidth: "100%",
        maxHeight: WM_MAX_HEIGHT,
        height: "auto",
        alignSelf: "flex-start",
      };
    }
    const fallbackAr = fallbackAspect.replace(/\s+/g, "");
    return {
      aspectRatio: fallbackAspect,
      width: `calc(${WM_MAX_HEIGHT}px * ${fallbackAr})`,
      maxWidth: "100%",
      maxHeight: WM_MAX_HEIGHT,
      height: "auto",
      alignSelf: "flex-start",
    };
  }

  if (ar && w && h) {
    return {
      aspectRatio: `${w} / ${h}`,
      width: `min(${ORIG_WIDTH}px, calc(${ORIG_MAX_HEIGHT}px * ${ar}))`,
      maxHeight: ORIG_MAX_HEIGHT,
      height: "auto",
      flexShrink: 0,
    };
  }

  return {
    aspectRatio: fallbackAspect,
    width: ORIG_WIDTH,
    maxHeight: ORIG_MAX_HEIGHT,
    height: "auto",
    flexShrink: 0,
  };
}
