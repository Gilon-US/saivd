"use client";

import { LinkIcon, MoreHorizontalIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import styles from "./pilot.module.css";
import { cx } from "./ui";
import { content } from "./content";
import { SendToLibraryControl } from "./SendToLibraryControl";
import { DashStatusChip } from "./DashStatusChip";
import type { DashMediaStatus } from "./dashMediaStatus";
import { useThumbAspect } from "./dashThumbAspect";
import { displayFileName } from "@/lib/display-file-name";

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
  selectMode?: boolean;
  selected?: boolean;
  onSelectedChange?: (next: boolean) => void;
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
  selectMode = false,
  selected = false,
  onSelectedChange,
}: DashboardCompactTileProps) {
  const thumb = useThumbAspect(thumbAspect);
  const shownName = displayFileName(filename);
  return (
    <article className={cx(styles.dashCompactTile, selected && styles.dashCardSelected)}>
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
        {selectMode ? (
          <label
            className={styles.dashCompactSelect}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <span className={styles.visuallyHidden}>Select {shownName}</span>
            <input
              type="checkbox"
              checked={selected}
              onChange={(e) => onSelectedChange?.(e.target.checked)}
            />
          </label>
        ) : null}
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
          <SendToLibraryControl
            mediaKind={mediaKind}
            mediaId={mediaId}
            filename={filename}
            buttonClassName={styles.dashCompactTileIconBtn}
            compact
            icon={<LinkIcon className="h-3.5 w-3.5" aria-hidden="true" />}
          />
        </div>
        <span className={styles.visuallyHidden}>{thumbAlt}</span>
      </div>
      <p className={styles.dashCompactTileName} title={shownName}>
        {shownName}
      </p>
      <p className={styles.sendToLibraryHint}>{content.nav.sendToLibraryHint}</p>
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
