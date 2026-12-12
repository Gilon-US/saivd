"use client";

import { LinkIcon, MoreHorizontalIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import styles from "./pilot.module.css";
import { cx } from "./ui";
import { OnProfileSwitch } from "./OnProfileSwitch";
import { DashStatusChip } from "./DashStatusChip";
import type { DashMediaStatus } from "./dashMediaStatus";

type DashboardCompactTileProps = {
  filename: string;
  thumbSrc: string | null;
  thumbAlt: string;
  thumbStyle?: CSSProperties;
  imgFilter?: CSSProperties;
  expanded: boolean;
  copyEnabled: boolean;
  onToggle: () => void;
  onCopyLink: () => void;
  status: DashMediaStatus;
  onProfile?: boolean;
  onOnProfileChange?: (next: boolean) => void;
  selectMode?: boolean;
  selected?: boolean;
  onSelectedChange?: (next: boolean) => void;
  switchId?: string;
};

/** Dense compact wall tile: square thumb, truncated title, overlay More + Copy. */
export function DashboardCompactRow({
  filename,
  thumbSrc,
  thumbAlt,
  thumbStyle,
  imgFilter,
  expanded,
  copyEnabled,
  onToggle,
  onCopyLink,
  status,
  onProfile = false,
  onOnProfileChange,
  selectMode = false,
  selected = false,
  onSelectedChange,
  switchId,
}: DashboardCompactTileProps) {
  return (
    <article className={cx(styles.dashCompactTile, selected && styles.dashCardSelected)}>
      <div
        className={styles.dashCompactTileMedia}
        style={thumbStyle}
        role="button"
        tabIndex={0}
        aria-label={`Expand ${filename}`}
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
            <span className={styles.visuallyHidden}>Select {filename}</span>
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
            aria-label={`More actions for ${filename}`}
            aria-expanded={expanded}
            title="More"
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
          >
            <MoreHorizontalIcon className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.dashCompactTileIconBtn}
            disabled={!copyEnabled}
            aria-label={
              copyEnabled ? `Copy link for ${filename}` : `Copy link unavailable for ${filename}`
            }
            title={copyEnabled ? "Copy link" : "Create a watermarked copy to share a link"}
            onClick={(e) => {
              e.stopPropagation();
              onCopyLink();
            }}
          >
            <LinkIcon className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
        <span className={styles.visuallyHidden}>{thumbAlt}</span>
      </div>
      <p className={styles.dashCompactTileName} title={filename}>
        {filename}
      </p>
      {onOnProfileChange ? (
        <OnProfileSwitch
          id={switchId}
          compact
          checked={onProfile}
          onChange={onOnProfileChange}
        />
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
