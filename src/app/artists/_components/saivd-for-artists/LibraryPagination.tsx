"use client";

import styles from "./pilot.module.css";
import { cx } from "./ui";

export const LIBRARY_PAGE_SIZES = [10, 20, 50] as const;
export type LibraryPageSize = (typeof LIBRARY_PAGE_SIZES)[number];

export type LibraryPaginationProps = {
  page: number;
  totalPages: number;
  total: number;
  pageSize: LibraryPageSize;
  itemLabel: string;
  itemLabelPlural: string;
  disabled?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: LibraryPageSize) => void;
};

export function LibraryPagination({
  page,
  totalPages,
  total,
  pageSize,
  itemLabel,
  itemLabelPlural,
  disabled = false,
  onPageChange,
  onPageSizeChange,
}: LibraryPaginationProps) {
  if (total <= 0) return null;

  const safeTotalPages = Math.max(1, totalPages || 1);
  const safePage = Math.min(Math.max(1, page), safeTotalPages);
  const label = total === 1 ? itemLabel : itemLabelPlural;

  return (
    <div className={styles.libPager} role="navigation" aria-label="Library pages">
      <div className={styles.libPagerMeta}>
        <span>
          Page {safePage} of {safeTotalPages}
          <span aria-hidden="true"> · </span>
          {total} {label}
        </span>
        <label className={styles.libPagerSize}>
          <span className={styles.visuallyHidden}>Items per page</span>
          <select
            className={styles.libPagerSizeSelect}
            value={pageSize}
            disabled={disabled}
            aria-label="Items per page"
            title="Items per page"
            onChange={(e) => onPageSizeChange(Number(e.target.value) as LibraryPageSize)}
          >
            {LIBRARY_PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size} per page
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={styles.libPagerNav}>
        <button
          type="button"
          className={cx(styles.libPagerBtn)}
          disabled={disabled || safePage <= 1}
          aria-label="Previous page"
          onClick={() => onPageChange(safePage - 1)}
        >
          <span aria-hidden="true">‹</span>
          Previous
        </button>
        <button
          type="button"
          className={cx(styles.libPagerBtn)}
          disabled={disabled || safePage >= safeTotalPages}
          aria-label="Next page"
          onClick={() => onPageChange(safePage + 1)}
        >
          Next
          <span aria-hidden="true">›</span>
        </button>
      </div>
    </div>
  );
}
