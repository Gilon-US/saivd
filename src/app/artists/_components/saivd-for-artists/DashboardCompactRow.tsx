"use client";

import { LinkIcon, MoreHorizontalIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import styles from "./pilot.module.css";
import { SendToLibraryControl } from "./SendToLibraryControl";
import { DashStatusChip } from "./DashStatusChip";
import type { DashMediaStatus } from "./dashMediaStatus";
import { useThumbAspect } from "./dashThumbAspect";
import { displayFileName } from "@/lib/display-file-name";
import { content } from "./content";
import type { SendLibraryGate } from "./sendLibraryGate";
import { SealingShield, SealingSweep } from "./SealingShield";

type DashboardCompactTileProps = {
  filename: string;
  mediaKind: "video" | "image";
  mediaId: string;
  thumbSrc: string | null;
  thumbAlt: string;
  thumbAspect?: number | null;
  imgFilter?: CSSProperties;
  expanded: boolean;
  onToggle: () => void;
  status: DashMediaStatus;
  sendGate: SendLibraryGate;
};

/** Dense compact wall tile: true-aspect thumb, truncated title, overlay More + Copy. */
export function DashboardCompactRow({
  filename,
  mediaKind,
  mediaId,
  thumbSrc,
  thumbAlt,
  thumbAspect,
  imgFilter,
  expanded,
  onToggle,
  status,
  sendGate,
}: DashboardCompactTileProps) {
  const thumb = useThumbAspect(thumbAspect);
  const shownName = displayFileName(filename);
  const sendNote =
    sendGate === "sealing"
      ? content.nav.sendToLibrarySealing
      : sendGate === "failed"
        ? content.nav.sendToLibraryFailed
        : null;
  return (
    <article className={styles.dashCompactTile}>
      <div
        className={styles.dashCompactTileMedia}
        style={thumb.style}
        role="button"
        tabIndex={0}
        aria-label={`Expand ${shownName}`}
        aria-expanded={expanded}
        onClick={() => onToggle()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggle();
          }
        }}
      >
        {thumbSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumbSrc}
            alt=""
            className={styles.dashCompactTileImg}
            style={imgFilter}
            onLoad={thumb.onImgLoad}
          />
        ) : (
          <span className={styles.dashCompactTileEmpty} aria-hidden="true" />
        )}
        {sendGate === "sealing" ? <SealingSweep /> : null}
        <div className={styles.dashCompactStatus}>
          <DashStatusChip status={status} compact />
        </div>
        <div className={styles.dashCompactTileActions}>
          <button
            type="button"
            className={styles.dashCompactTileIconBtn}
            aria-label={`More actions for ${shownName}`}
            aria-expanded={expanded}
            title="More"
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
          >
            <MoreHorizontalIcon className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          {sendGate !== "failed" ? (
            <SendToLibraryControl
              mediaKind={mediaKind}
              mediaId={mediaId}
              filename={filename}
              buttonClassName={styles.dashCompactTileIconBtn}
              compact
              hideHint
              hideGateNote
              gate={sendGate}
              icon={<LinkIcon className="h-3.5 w-3.5" aria-hidden="true" />}
            />
          ) : null}
        </div>
        <span className={styles.visuallyHidden}>{thumbAlt}</span>
      </div>
      <p className={styles.dashCompactTileName} title={shownName}>
        {shownName}
      </p>
      {sendNote ? (
        <p
          className={
            sendGate === "sealing"
              ? `${styles.dashCompactSendNote} ${styles.dashCompactSendNoteSealing}`
              : styles.dashCompactSendNote
          }
        >
          {sendGate === "sealing" ? <SealingShield size={14} /> : null}
          <span>{sendNote}</span>
        </p>
      ) : null}
    </article>
  );
}

export function CompactCollapseButton({ onClick }: { onClick: () => void }): ReactNode {
  return (
    <button type="button" className={styles.dashCollapseBtn} onClick={onClick}>
      Collapse
    </button>
  );
}
