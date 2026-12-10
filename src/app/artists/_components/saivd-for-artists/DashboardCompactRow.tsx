"use client";

import { LinkIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { useProfile } from "@/contexts/ProfileContext";
import styles from "./pilot.module.css";

function BoundToLine() {
  const { profile } = useProfile();
  const name = profile?.display_name?.trim();
  if (!name) return null;
  return <span className={styles.dashCompactBoundTo}>Bound to {name}</span>;
}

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
    <article className={styles.dashCompactRow}>
      <button
        type="button"
        className={styles.dashCompactHit}
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <span
          className={styles.dashCompactThumb}
          style={thumbStyle}
          aria-hidden={thumbSrc ? undefined : true}
        >
          {thumbSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumbSrc}
              alt=""
              className={styles.dashCompactThumbImg}
              style={imgFilter}
            />
          ) : (
            <span className={styles.dashCompactThumbEmpty} />
          )}
        </span>
        <span className={styles.dashCompactText}>
          <span className={styles.dashCompactName} title={filename}>
            {filename}
          </span>
          {metaLine ? <span className={styles.dashCompactMeta}>{metaLine}</span> : null}
          <BoundToLine />
          <span className={styles.dashCompactStatus}>{statusLabel}</span>
          <span className={styles.visuallyHidden}>{thumbAlt}</span>
        </span>
      </button>
      <div className={styles.dashCompactActions}>
        <button
          type="button"
          className={styles.dashCompactMore}
          aria-expanded={expanded}
          onClick={onToggle}
        >
          More
        </button>
        <button
          type="button"
          className={styles.dashCompactCopy}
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
          <LinkIcon className="h-4 w-4" aria-hidden="true" />
          <span className={styles.dashCompactCopyLabel}>Copy link</span>
        </button>
      </div>
    </article>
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
