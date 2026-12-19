"use client";

import { useEffect, useId, useRef, useState, type ComponentType, type ReactNode, type SVGProps } from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  GalleryVerticalIcon,
  LayoutGridIcon,
  ListIcon,
  XIcon,
} from "lucide-react";
import styles from "./pilot.module.css";
import { LibraryFilterPanel } from "./LibraryFilterPanel";
import { SaivdSearchIcon } from "./Logo";
import { cx } from "./ui";
import type { PanelFilters, SortOption } from "./dashLibraryUtils";
import {
  LIBRARY_VIEW_OPTIONS,
  type LibraryViewMode,
} from "./libraryViewMode";

type LucideIcon = ComponentType<SVGProps<SVGSVGElement> & { className?: string }>;

const VIEW_ICONS: Record<LibraryViewMode, LucideIcon> = {
  list: ListIcon,
  compact: LayoutGridIcon,
  full: GalleryVerticalIcon,
};

const VIEW_LABELS: Record<LibraryViewMode, "List" | "Compact" | "Full"> = {
  list: "List",
  compact: "Compact",
  full: "Full",
};

export type LibraryViewToggleProps = {
  viewMode: LibraryViewMode;
  onViewModeChange: (mode: LibraryViewMode) => void;
  /** When false, omit the field label (for the featuring row). Default true. */
  labeled?: boolean;
};

/** List / Compact / Full view menu used in the Binding Studio toolbar. */
export function LibraryViewToggle({
  viewMode,
  onViewModeChange,
  labeled = true,
}: LibraryViewToggleProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonId = useId();
  const menuId = useId();
  const CurrentIcon = VIEW_ICONS[viewMode];
  const triggerLabel = `View: ${VIEW_LABELS[viewMode]}`;

  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    };
    const onPointer = (e: MouseEvent) => {
      const root = wrapRef.current;
      if (!root) return;
      if (e.target instanceof Node && !root.contains(e.target)) {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  const selectMode = (mode: LibraryViewMode) => {
    onViewModeChange(mode);
    setOpen(false);
  };

  const menuEl = (
    <div className={styles.libViewMenuWrap} ref={wrapRef}>
      <button
        type="button"
        id={buttonId}
        className={styles.libViewMenuBtn}
        aria-label={triggerLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        title={`${VIEW_LABELS[viewMode]} view`}
        onClick={() => setOpen((prev) => !prev)}
      >
        <CurrentIcon className="h-4 w-4" aria-hidden="true" />
        <ChevronDownIcon className={styles.libViewMenuChevron} aria-hidden="true" />
      </button>
      {open ? (
        <div
          id={menuId}
          className={styles.libViewMenuPanel}
          role="listbox"
          aria-labelledby={buttonId}
          aria-label="View"
        >
          {LIBRARY_VIEW_OPTIONS.map(({ mode, label }) => {
            const Icon = VIEW_ICONS[mode];
            const selected = viewMode === mode;
            return (
              <button
                key={mode}
                type="button"
                role="option"
                className={cx(styles.libViewMenuItem, selected && styles.libViewMenuItemOn)}
                aria-label={`View: ${label}`}
                aria-selected={selected}
                onClick={() => selectMode(mode)}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
                {selected ? (
                  <CheckIcon className={styles.libViewMenuCheck} aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );

  if (!labeled) return menuEl;

  return (
    <div className={styles.libField}>
      <span className={styles.libFieldLabel}>View</span>
      {menuEl}
    </div>
  );
}

export type LibraryToolbarProps = {
  searchId?: string;
  searchPlaceholder?: string;
  query?: string;
  onQueryChange?: (query: string) => void;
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
  /** Profile Work uses large tiles only; hide List/Compact/Full there. */
  showViewToggle?: boolean;
  /** Binding Studio keeps search in the hero; omit the toolbar search row. */
  showSearch?: boolean;
  /**
   * Optional control shown next to search on narrow dashboards (≤560px).
   * Desktop keeps this hidden so layout stays unchanged.
   */
  searchTrailing?: ReactNode;
  /** Binding Studio Select button, shown to the left of Sort. */
  leadingControl?: ReactNode;
  /** Extra row under the toolbar, used for Select-mode bulk actions. */
  toolbarFooter?: ReactNode;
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
  showSearch = true,
  searchTrailing,
  leadingControl,
  toolbarFooter,
}: LibraryToolbarProps) {
  const searchOn = Boolean(showSearch && searchId && onQueryChange);
  return (
    <div className={styles.libToolbar} role="group" aria-label="Library filters">
      {searchOn ? (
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
                value={query ?? ""}
                onChange={(e) => onQueryChange?.(e.target.value)}
                autoComplete="off"
              />
              {query ? (
                <button
                  type="button"
                  className={styles.libSearchClear}
                  onClick={() => onQueryChange?.("")}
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
      ) : null}
      <div className={styles.libToolbarLeft}>
        {leadingControl}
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
      {toolbarFooter}
    </div>
  );
}
