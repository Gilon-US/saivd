"use client";

import type { ReactNode } from "react";
import styles from "./pilot.module.css";
import { SendToLibraryControl } from "./SendToLibraryControl";
import type { SendLibraryGate } from "./sendLibraryGate";

type MediaSharePanelProps = {
  mediaKind: "video" | "image";
  mediaId: string;
  filename: string;
  /** Kept for call-site compatibility; public share links are not offered here. */
  publicLinksEnabled: boolean;
  sendGate: SendLibraryGate;
  /** Outline actions and original note. */
  libraryActions?: ReactNode;
};

/**
 * Dashboard share strip: Send to Library opens the claim-link dialog.
 * Public share links are not offered on the creator side.
 */
export function MediaSharePanel({
  mediaKind,
  mediaId,
  filename,
  sendGate,
  libraryActions,
}: MediaSharePanelProps) {
  return (
    <aside className={styles.dashSharePanel} aria-label="Share your watermarked content">
      <div className={styles.dashSharePanelInner}>
        <SendToLibraryControl
          mediaKind={mediaKind}
          mediaId={mediaId}
          filename={filename}
          buttonClassName={styles.dashShareSendPrimary}
          hintAfterClick
          gate={sendGate}
        />

        {libraryActions ? (
          <div className={styles.dashShareDetails}>
            <div className={styles.dashShareLibraryActions}>{libraryActions}</div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
