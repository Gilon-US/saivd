import type { CSSProperties } from "react";

export type ThumbKind = "watermarked" | "original";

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
