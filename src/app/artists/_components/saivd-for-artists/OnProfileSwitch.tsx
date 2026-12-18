"use client";

import styles from "./pilot.module.css";
import { content } from "./content";
import { cx } from "./ui";

type OnProfileSwitchProps = {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  id?: string;
  compact?: boolean;
};

/** Prominent on-card control: mark this item for the Library claim link. */
export function OnProfileSwitch({
  checked,
  onChange,
  disabled,
  id,
  compact,
}: OnProfileSwitchProps) {
  return (
    <label
      className={cx(styles.onProfileSwitch, compact && styles.onProfileSwitchCompact)}
      htmlFor={id}
    >
      <input
        id={id}
        type="checkbox"
        className={styles.onProfileSwitchInput}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className={styles.onProfileSwitchTrack} aria-hidden="true">
        <span className={styles.onProfileSwitchThumb} />
      </span>
      <span className={styles.onProfileSwitchLabel}>{content.dashboard.onProfileToggle}</span>
    </label>
  );
}
