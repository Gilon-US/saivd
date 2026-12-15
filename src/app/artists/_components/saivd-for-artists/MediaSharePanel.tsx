"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./pilot.module.css";
import { workPageHref } from "./screens/WorkPieceScreen";

type MediaSharePanelProps = {
  mediaKind: "video" | "image";
  mediaId: string;
  filename: string;
  /** Kept for call-site compatibility; public share links are not offered yet. */
  publicLinksEnabled: boolean;
  /** Library downloads / More — always shown when provided. */
  libraryActions?: ReactNode;
};

/**
 * Dashboard share strip: Open work page stays live. Public share actions are
 * disabled until viewer.saivd.io links ship.
 */
export function MediaSharePanel({
  mediaKind,
  mediaId,
  libraryActions,
}: MediaSharePanelProps) {
  const workUrl = workPageHref(mediaKind, mediaId);

  return (
    <aside className={styles.dashSharePanel} aria-label="Share your watermarked content">
      <div className={styles.dashSharePanelInner}>
        <div className={styles.dashSharePrimaryRow}>
          <button type="button" className={styles.dashShareCopyBtn} disabled>
            Public link coming soon
          </button>
          <Link className={styles.dashShareCopyBtn} href={workUrl}>
            Open work page
          </Link>
        </div>

        {libraryActions ? (
          <div className={styles.dashShareDetails}>
            <div className={styles.dashShareLibraryActions}>{libraryActions}</div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
