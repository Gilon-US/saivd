"use client";

import type { ReactNode } from "react";
import { LayoutGridIcon, LayoutListIcon, XIcon } from "lucide-react";
import styles from "./pilot.module.css";
import { LibraryFilterPanel } from "./LibraryFilterPanel";
import { SaivdSearchIcon } from "./Logo";
import { cx } from "./ui";
import type { PanelFilters, SortOption } from "./dashLibraryUtils";
import type { LibraryViewMode } from "./libraryViewMode";

export type LibraryViewToggleProps = {
  viewMode: LibraryViewMode;
  onViewModeChange: (mode: LibraryViewMode) => void;
  /** When false, omit the field label (for the featuring row). Default true. */
  labeled?: boolean;
};

/** Compact / Full switch used in the library toolbar or featuring row. */
export function LibraryViewToggle({
  viewMode,
  onViewModeChange,
  labeled = true,
}: LibraryViewToggleProps) {
  const switchEl = (
    <div className={styles.libViewSwitch} role="group" aria-label="Library view">
      <button
        type="button"
        className={cx(styles.libViewBtn, viewMode === "compact" && styles.libViewBtnOn)}
        aria-label="Compact"
        aria-pressed={viewMode === "compact"}
        title="Dense thumbnail wall"
        onClick={() => onViewModeChange("compact")}
      >
        <LayoutGridIcon className="h-4 w-4" aria-hidden="true" />
        <span className={styles.libViewBtnText}>Compact</span>
      </button>
      <button
        type="button"
        className={cx(styles.libViewBtn, viewMode === "full" && styles.libViewBtnOn)}
        aria-label="Full"
        aria-pressed={viewMode === "full"}
        title="Larger cards with details"
        onClick={() => onViewModeChange("full")}
      >
        <LayoutListIcon className="h-4 w-4" aria-hidden="true" />
        <span className={styles.libViewBtnText}>Full</span>
      </button>
    </div>
  );

  if (!labeled) return switchEl;

  return (
    <div className={styles.libField}>
      <span className={styles.libFieldLabel}>View</span>
      {switchEl}
    </div>
  );
}

export type LibraryToolbarProps = {
  searchId: string;
  searchPlaceholder?: string;
  query: string;
  onQueryChange: (query: string) => void;
  sort: SortOption;
  onSortChange: (sort: SortOption) => void;
  filterOpen: boolean;
  onFilterOpenChange: (open: boolean) => void;
  panel: PanelFilters;
  onPanelChange: (panel: PanelFilters) => void;
  onClearPanel: () => void;
  fileTypeOptions: string[];
  showLength: boolean;
  viewMode: LibraryViewMode;
  onViewModeChange: (mode: LibraryViewMode) => void;
  /** Profile Work uses large tiles only; hide Compact/Full there. */
  showViewToggle?: boolean;
  /**
   * Optional control shown next to search on narrow dashboards (≤560px).
   * Desktop keeps this hidden so layout stays unchanged.
   */
  searchTrailing?: ReactNode;
};

/** Search + Sort / Filter / View controls shared by dashboard and profile Work. */
export function LibraryToolbar({
  searchId,
  searchPlaceholder = "Search your registered work",
  query,
  onQueryChange,
  sort,
  onSortChange,
  filterOpen,
  onFilterOpenChange,
  panel,
  onPanelChange,
  onClearPanel,
  fileTypeOptions,
  showLength,
  viewMode,
  onViewModeChange,
  showViewToggle = true,
  searchTrailing,
}: LibraryToolbarProps) {
  return (
    <div className={styles.libToolbar} role="group" aria-label="Library filters">
      <div className={styles.libToolbarRight}>
        <div className={styles.libSearchBindRow}>
          <label className={styles.libSearch} htmlFor={searchId}>
            <SaivdSearchIcon className={styles.libSearchIcon} size={22} />
            <span className={styles.visuallyHidden}>{searchPlaceholder}</span>
            <input
              id={searchId}
              type="search"
              className={styles.libSearchInput}
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              autoComplete="off"
            />
            {query ? (
              <button
                type="button"
                className={styles.libSearchClear}
                onClick={() => onQueryChange("")}
                aria-label="Clear search"
              >
                <XIcon className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </label>
          {searchTrailing ? (
            <div className={styles.libSearchTrailing}>{searchTrailing}</div>
          ) : null}
        </div>
      </div>
      <div className={styles.libToolbarLeft}>
        <label className={styles.libField}>
          <span className={styles.libFieldLabel}>Sort</span>
          <select
            className={cx(styles.libSelect, styles.libSelectDesktop)}
            value={sort}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            aria-label="Sort"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name_asc">Name A to Z</option>
            <option value="name_desc">Name Z to A</option>
            <option value="featured">Featured in Profile</option>
          </select>
          <select
            className={cx(styles.libSelect, styles.libSelectMobile)}
            value={sort}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            aria-label="Sort"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="name_asc">A to Z</option>
            <option value="name_desc">Z to A</option>
            <option value="featured">Featured</option>
          </select>
        </label>
        <div className={styles.libField}>
          <span className={styles.libFieldLabel}>Filter</span>
          <LibraryFilterPanel
            open={filterOpen}
            onOpenChange={onFilterOpenChange}
            panel={panel}
            onChange={onPanelChange}
            onClear={onClearPanel}
            fileTypeOptions={fileTypeOptions}
            showLength={showLength}
          />
        </div>
        {showViewToggle ? (
          <LibraryViewToggle viewMode={viewMode} onViewModeChange={onViewModeChange} />
        ) : null}
      </div>
    </div>
  );
}
