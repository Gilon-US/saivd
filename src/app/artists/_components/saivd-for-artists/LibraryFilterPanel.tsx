"use client";

import { useEffect, useId, useRef } from "react";
import styles from "./pilot.module.css";
import {
  DATE_FILTER_OPTIONS,
  LENGTH_BUCKET_OPTIONS,
  SIZE_BUCKET_OPTIONS,
  countPanelFilters,
  toggleListValue,
  type DateFilter,
  type LengthBucket,
  type PanelFilters,
  type SizeBucket,
} from "./dashLibraryUtils";

type LibraryFilterPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  panel: PanelFilters;
  onChange: (next: PanelFilters) => void;
  onClear: () => void;
  fileTypeOptions: string[];
  showLength: boolean;
};

export function LibraryFilterPanel({
  open,
  onOpenChange,
  panel,
  onChange,
  onClear,
  fileTypeOptions,
  showLength,
}: LibraryFilterPanelProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonId = useId();
  const panelId = useId();
  const activeCount = countPanelFilters(panel);
  const buttonLabel = activeCount > 0 ? `Filter (${activeCount})` : "Filter";

  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onOpenChange(false);
      }
    };
    const onPointer = (e: MouseEvent) => {
      const root = wrapRef.current;
      if (!root) return;
      if (e.target instanceof Node && !root.contains(e.target)) {
        onOpenChange(false);
      }
    };

    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    const mq = window.matchMedia("(max-width: 720px)");
    if (mq.matches) document.body.style.overflow = "hidden";
    const onChangeMq = () => {
      document.body.style.overflow = mq.matches && open ? "hidden" : prev;
    };
    mq.addEventListener("change", onChangeMq);
    return () => {
      document.body.style.overflow = prev;
      mq.removeEventListener("change", onChangeMq);
    };
  }, [open]);

  return (
    <div className={styles.libFilterWrap} ref={wrapRef}>
      <button
        type="button"
        id={buttonId}
        className={styles.libFilterBtn}
        aria-label="Filter"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpenChange(!open)}
      >
        {buttonLabel}
      </button>
      {open ? (
        <>
          <button
            type="button"
            className={styles.libFilterBackdrop}
            aria-label="Close filters"
            onClick={() => onOpenChange(false)}
          />
          <div
            id={panelId}
            className={styles.libFilterPanel}
            role="dialog"
            aria-label="Library filters"
            aria-labelledby={buttonId}
          >
            <div className={styles.libFilterPanelHead}>
              <span className={styles.libFilterPanelTitle}>Filters</span>
              <button type="button" className={`${styles.libClearAll} ${styles.libFilterClearDesk}`} onClick={onClear}>
                Clear
              </button>
            </div>

            <div className={styles.libFilterPanelBody}>
              <fieldset className={styles.libFilterGroup}>
                <legend className={styles.libFilterLegend}>File type</legend>
                {fileTypeOptions.length === 0 ? (
                  <p className={styles.libFilterEmpty}>No types in this tab yet.</p>
                ) : (
                  <div className={styles.libFilterOptions}>
                    {fileTypeOptions.map((type) => {
                      const id = `${panelId}-type-${type}`;
                      const checked = panel.fileTypes.includes(type);
                      return (
                        <label key={type} className={styles.libFilterOption} htmlFor={id}>
                          <input
                            id={id}
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              onChange({
                                ...panel,
                                fileTypes: toggleListValue(panel.fileTypes, type),
                              })
                            }
                          />
                          <span>{type}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </fieldset>

              <fieldset className={styles.libFilterGroup}>
                <legend className={styles.libFilterLegend}>File size</legend>
                <div className={styles.libFilterOptions}>
                  {SIZE_BUCKET_OPTIONS.map((opt) => {
                    const id = `${panelId}-size-${opt.value}`;
                    const checked = panel.sizeBuckets.includes(opt.value);
                    return (
                      <label key={opt.value} className={styles.libFilterOption} htmlFor={id}>
                        <input
                          id={id}
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            onChange({
                              ...panel,
                              sizeBuckets: toggleListValue(
                                panel.sizeBuckets,
                                opt.value as SizeBucket,
                              ),
                            })
                          }
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className={styles.libFilterGroup}>
                <legend className={styles.libFilterLegend}>Date</legend>
                <div className={styles.libFilterOptions}>
                  {DATE_FILTER_OPTIONS.map((opt) => {
                    const id = `${panelId}-date-${opt.value}`;
                    const checked = panel.dateFilters.includes(opt.value);
                    return (
                      <label key={opt.value} className={styles.libFilterOption} htmlFor={id}>
                        <input
                          id={id}
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            onChange({
                              ...panel,
                              dateFilters: toggleListValue(
                                panel.dateFilters,
                                opt.value as DateFilter,
                              ),
                            })
                          }
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {showLength ? (
                <fieldset className={styles.libFilterGroup}>
                  <legend className={styles.libFilterLegend}>Length</legend>
                  <div className={styles.libFilterOptions}>
                    {LENGTH_BUCKET_OPTIONS.map((opt) => {
                      const id = `${panelId}-len-${opt.value}`;
                      const checked = panel.lengthBuckets.includes(opt.value);
                      return (
                        <label key={opt.value} className={styles.libFilterOption} htmlFor={id}>
                          <input
                            id={id}
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              onChange({
                                ...panel,
                                lengthBuckets: toggleListValue(
                                  panel.lengthBuckets,
                                  opt.value as LengthBucket,
                                ),
                              })
                            }
                          />
                          <span>{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ) : null}
            </div>

            <div className={styles.libFilterPanelFoot}>
              <button type="button" className={styles.libFilterFootClear} onClick={onClear}>
                Clear
              </button>
              <button type="button" className={styles.libFilterDone} onClick={() => onOpenChange(false)}>
                Done
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
