"use client";

import styles from "./pilot.module.css";
import { cx } from "./ui";
import {
  dashMediaStatusMeta,
  type DashMediaStatus,
} from "./dashMediaStatus";

type DashStatusChipProps = {
  status: DashMediaStatus;
  compact?: boolean;
};

const STATUS_CLASS: Record<DashMediaStatus, string> = {
  watermarked: styles.dashStatusChip_watermarked,
  preparing: styles.dashStatusChip_preparing,
  needs_watermark: styles.dashStatusChip_needs_watermark,
  failed: styles.dashStatusChip_failed,
};

export function DashStatusChip({ status, compact = false }: DashStatusChipProps) {
  const meta = dashMediaStatusMeta(status);
  return (
    <span
      className={cx(
        styles.dashStatusChip,
        STATUS_CLASS[meta.id],
        compact && styles.dashStatusChipCompact,
      )}
    >
      {meta.label}
    </span>
  );
}
