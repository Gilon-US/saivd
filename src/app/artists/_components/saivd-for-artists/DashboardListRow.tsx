"use client";

import type { ReactNode } from "react";
import styles from "./pilot.module.css";
import { cx } from "./ui";
import { OnProfileSwitch } from "./OnProfileSwitch";
import { DashStatusChip } from "./DashStatusChip";
import type { DashMediaStatus } from "./dashMediaStatus";

type DashboardListRowProps = {
  filename: string;
  detailLine: string;
  thumbSrc: string | null;
  thumbAlt: string;
  status: DashMediaStatus;
  onOpen: () => void;
  onProfile?: boolean;
  onOnProfileChange?: (next: boolean) => void;
  selectMode?: boolean;
  selected?: boolean;
  onSelectedChange?: (next: boolean) => void;
  switchId?: string;
  deleteControl?: ReactNode;
};

/** List view row: 56px square thumb, title + date, status, Add to Library. */
export function DashboardListRow({
  filename,
  detailLine,
  thumbSrc,
  thumbAlt,
  status,
  onOpen,
  onProfile = false,
  onOnProfileChange,
  selectMode = false,
  selected = false,
  onSelectedChange,
  switchId,
  deleteControl,
}: DashboardListRowProps) {
  return (
    <article className={cx(styles.dashListRow, selected && styles.dashCardSelected)}>
      {selectMode ? (
        <label className={styles.dashListSelect}>
          <span className={styles.visuallyHidden}>Select {filename}</span>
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
        onClick={onOpen}
        aria-label={`Open ${filename}`}
      >
        {thumbSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbSrc} alt="" className={styles.dashListThumbImg} loading="lazy" />
        ) : (
          <span className={styles.dashListThumbEmpty} aria-hidden="true">
            —
          </span>
        )}
        <span className={styles.visuallyHidden}>{thumbAlt}</span>
      </button>
      <div className={styles.dashListText}>
        <p className={styles.dashListTitle} title={filename}>
          {filename}
        </p>
        {detailLine ? <p className={styles.dashListMeta}>{detailLine}</p> : null}
      </div>
      <div className={styles.dashListStatus}>
        <DashStatusChip status={status} />
      </div>
      {onOnProfileChange ? (
        <div className={styles.dashListLibrary}>
          <OnProfileSwitch
            id={switchId}
            checked={onProfile}
            onChange={onOnProfileChange}
          />
        </div>
      ) : null}
      {deleteControl ? <div className={styles.dashListDelete}>{deleteControl}</div> : null}
    </article>
  );
}
