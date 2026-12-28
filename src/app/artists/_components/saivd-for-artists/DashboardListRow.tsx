"use client";

import type { ReactNode } from "react";
import styles from "./pilot.module.css";
import { cx } from "./ui";
import { DashStatusChip } from "./DashStatusChip";
import type { DashMediaStatus } from "./dashMediaStatus";
import { useThumbAspect } from "./dashThumbAspect";
import { displayFileName } from "@/lib/display-file-name";

type DashboardListRowProps = {
  filename: string;
  detailLine: string;
  thumbSrc: string | null;
  thumbAlt: string;
  thumbAspect?: number | null;
  status: DashMediaStatus;
  onOpen: () => void;
  selectMode?: boolean;
  selected?: boolean;
  onSelectedChange?: (next: boolean) => void;
  deleteControl?: ReactNode;
};

/** List view row: true-aspect thumb, title + date, status. */
export function DashboardListRow({
  filename,
  detailLine,
  thumbSrc,
  thumbAlt,
  thumbAspect,
  status,
  onOpen,
  selectMode = false,
  selected = false,
  onSelectedChange,
  deleteControl,
}: DashboardListRowProps) {
  const thumb = useThumbAspect(thumbAspect);
  const shownName = displayFileName(filename);
  return (
    <article className={cx(styles.dashListRow, selected && styles.dashCardSelected)}>
      {selectMode ? (
        <label className={styles.dashListSelect}>
          <span className={styles.visuallyHidden}>Select {shownName}</span>
          <input
            type="checkbox"
            checked={selected}
            onChange={(e) => onSelectedChange?.(e.target.checked)}
          />
        </label>
      ) : null}
      <button
        type="button"
        className={styles.dashListThumb}
        style={thumb.style}
        onClick={onOpen}
        aria-label={`Open ${shownName}`}
      >
        {thumbSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumbSrc}
            alt=""
            className={styles.dashListThumbImg}
            loading="lazy"
            onLoad={thumb.onImgLoad}
          />
        ) : (
          <span className={styles.dashListThumbEmpty} aria-hidden="true">
            —
          </span>
        )}
        <span className={styles.visuallyHidden}>{thumbAlt}</span>
      </button>
      <div className={styles.dashListText}>
        <p className={styles.dashListTitle} title={shownName}>
          {shownName}
        </p>
        {detailLine ? <p className={styles.dashListMeta}>{detailLine}</p> : null}
      </div>
      <div className={styles.dashListStatus}>
        <DashStatusChip status={status} />
      </div>
      {deleteControl ? <div className={styles.dashListDelete}>{deleteControl}</div> : null}
    </article>
  );
}
