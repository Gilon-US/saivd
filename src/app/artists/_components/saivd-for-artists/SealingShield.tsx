"use client";

import { useId } from "react";
import { SHIELD_PATH } from "./Logo";
import styles from "./pilot.module.css";

/** Saivd shield with a lime fill that rises and loops while a piece is sealing. */
export function SealingShield({ size = 18 }: { size?: number }) {
  const clipId = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 1800 1944"
      width={size}
      height={Math.round((size * 1944) / 1800)}
      className={styles.sealingShield}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={SHIELD_PATH} fillRule="evenodd" />
        </clipPath>
      </defs>
      <path
        d={SHIELD_PATH}
        fill="none"
        fillRule="evenodd"
        stroke="currentColor"
        strokeWidth="70"
      />
      <g clipPath={`url(#${clipId})`}>
        <rect
          className={styles.sealingShieldFill}
          x="0"
          y="0"
          width="1800"
          height="1944"
          fill="#C9EA6E"
        />
      </g>
    </svg>
  );
}

/** Faint light line that sweeps across a sealing thumbnail. */
export function SealingSweep() {
  return <span className={styles.sealingSweep} aria-hidden="true" />;
}
