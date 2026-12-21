"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./pilot.module.css";
import { content } from "./content";
import { SendToLibraryControl } from "./SendToLibraryControl";
import { workPageHref } from "./screens/WorkPieceScreen";

type MediaSharePanelProps = {
  mediaKind: "video" | "image";
  mediaId: string;
  filename: string;
  /** Kept for call-site compatibility; public share links are not offered here. */
  publicLinksEnabled: boolean;
  /** Library downloads / More — always shown when provided. */
  libraryActions?: ReactNode;
};

/**
 * Dashboard share strip: Send to Library opens the claim-link dialog.
 * Open work page stays live. Public share links are not offered on the creator side.
 */
export function MediaSharePanel({
  mediaKind,
  mediaId,
  filename,
  libraryActions,
}: MediaSharePanelProps) {
  const workUrl = workPageHref(mediaKind, mediaId);

  return (
    <aside className={styles.dashSharePanel} aria-label="Share your watermarked content">
      <div className={styles.dashSharePanelInner}>
        <div className={styles.dashSharePrimaryRow}>
          <SendToLibraryControl
            mediaKind={mediaKind}
            mediaId={mediaId}
            filename={filename}
            buttonClassName={styles.dashShareCopyBtn}
            hideHint
          />
          <Link className={styles.dashShareCopyBtn} href={workUrl}>
            Open work page
          </Link>
        </div>
        <p className={styles.sendToLibraryHint}>{content.nav.sendToLibraryHint}</p>

        {libraryActions ? (
          <div className={styles.dashShareDetails}>
            <div className={styles.dashShareLibraryActions}>{libraryActions}</div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
