"use client";

import { ChevronDownIcon, LinkIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import styles from "./pilot.module.css";

type DashboardCompactRowProps = {
  filename: string;
  metaLine: string;
  statusLabel: string;
  thumbSrc: string | null;
  thumbAlt: string;
  thumbStyle?: CSSProperties;
  imgFilter?: CSSProperties;
  expanded: boolean;
  copyEnabled: boolean;
  onToggle: () => void;
  onCopyLink: () => void;
};

export function DashboardCompactRow({
  filename,
  metaLine,
  statusLabel,
  thumbSrc,
  thumbAlt,
  thumbStyle,
  imgFilter,
  expanded,
  copyEnabled,
  onToggle,
  onCopyLink,
}: DashboardCompactRowProps) {
  return (
    <div className={styles.dashCompactRow}>
      <button
        type="button"
        className={styles.dashCompactHit}
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <span className={styles.dashCompactThumb} style={thumbStyle} aria-hidden={thumbSrc ? undefined : true}>
          {thumbSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumbSrc} alt="" className={styles.dashCompactThumbImg} style={imgFilter} />
          ) : (
            <span className={styles.dashCompactThumbEmpty} />
          )}
        </span>
        <span className={styles.dashCompactText}>
          <span className={styles.dashCompactName} title={filename}>
            {filename}
          </span>
          {metaLine ? <span className={styles.dashCompactMeta}>{metaLine}</span> : null}
          <span className={styles.visuallyHidden}>{thumbAlt}</span>
        </span>
        <span className={styles.dashCompactStatus}>{statusLabel}</span>
        <ChevronDownIcon
          className={expanded ? `${styles.dashCompactChevron} ${styles.dashCompactChevronOpen}` : styles.dashCompactChevron}
          aria-hidden="true"
        />
      </button>
      <button
        type="button"
        className={styles.dashCompactCopy}
        disabled={!copyEnabled}
        aria-label={copyEnabled ? `Copy link for ${filename}` : `Copy link unavailable for ${filename}`}
        title={copyEnabled ? "Copy link" : "Create a watermarked copy to share a link"}
        onClick={(e) => {
          e.stopPropagation();
          onCopyLink();
        }}
      >
        <LinkIcon className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function compactStatusLabel(hasWatermarked: boolean): string {
  return hasWatermarked ? "Watermarked" : "Not watermarked yet";
}

export function CompactCollapseButton({ onClick }: { onClick: () => void }): ReactNode {
  return (
    <button type="button" className={styles.dashCollapseBtn} onClick={onClick}>
      Collapse
    </button>
  );
}
