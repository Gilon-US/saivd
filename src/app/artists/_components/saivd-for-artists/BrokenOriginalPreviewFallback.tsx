"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "./pilot.module.css";

/**
 * Dashboard-only: when an Original preview <img> fails (e.g. standardized-preview 502),
 * replace it with a plain "Preview unavailable" panel. Does not touch shared ImageGrid.
 */
export function BrokenOriginalPreviewFallback({
  children,
  watchKey,
}: {
  children: ReactNode;
  watchKey: string | number;
}) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const replace = (img: HTMLImageElement) => {
      if (img.dataset.previewFallback === "1") return;
      // OriginalSlotThumb manages its own standardized → /original fallback.
      if (img.dataset.previewManaged === "1") return;
      if (!/original/i.test(img.alt || "")) return;
      img.dataset.previewFallback = "1";
      const panel = document.createElement("div");
      panel.className = styles.previewUnavailable;
      panel.setAttribute("role", "img");
      panel.setAttribute("aria-label", "Preview unavailable");
      panel.textContent = "Preview unavailable";
      img.replaceWith(panel);
    };

    const consider = (img: HTMLImageElement) => {
      if (img.dataset.previewFallback === "1") return;
      if (img.dataset.previewManaged === "1") return;
      if (!/original/i.test(img.alt || "")) return;
      if (img.dataset.previewFallbackBound !== "1") {
        img.dataset.previewFallbackBound = "1";
        img.addEventListener("error", () => replace(img));
      }
      // Already failed (including lazy loads that finished before we bound).
      if (img.complete && img.naturalWidth === 0) replace(img);
    };

    const scan = () => {
      root.querySelectorAll("img").forEach((node) => consider(node as HTMLImageElement));
    };

    scan();
    const mo = new MutationObserver(scan);
    mo.observe(root, { childList: true, subtree: true });
    const poll = window.setInterval(scan, 500);
    const stopPoll = window.setTimeout(() => window.clearInterval(poll), 15000);

    return () => {
      mo.disconnect();
      window.clearInterval(poll);
      window.clearTimeout(stopPoll);
    };
  }, [watchKey]);

  return (
    <div ref={rootRef} className={styles.dashMedia}>
      {children}
    </div>
  );
}
