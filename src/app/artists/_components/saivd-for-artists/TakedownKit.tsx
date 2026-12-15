"use client";

// The takedown kit: turns a copy report into a ready notice the artist sends themselves,
// with the clip's Saivd record attached. Nothing is sent from here.

import { useState } from "react";
import styles from "./pilot.module.css";
import { content, fill } from "./content";
import { formatDate, formatTime } from "./helpers";
import type { Artist, Work } from "./mock-data";
import { Eyebrow, cx } from "./ui";

export default function TakedownKit({ work, artist, platform }: { work: Work; artist: Artist; platform: string }) {
  const c = content.takedown;
  const values = {
    platform,
    artist: artist.name,
    title: work.title,
    date: formatDate(work.registeredIso),
    time: formatTime(work.registeredIso),
    tz: content.dates.timeZoneLabel,
    link: "Public link coming soon",
    recordId: work.recordId,
  };
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(() => fill(c.notice, values));
  const [copied, setCopied] = useState(false);

  if (!open) {
    return (
      <button type="button" className={cx(styles.btn, styles.btnGhost)} onClick={() => setOpen(true)}>
        {c.open}
      </button>
    );
  }
  return (
    <div className={styles.takedown}>
      <Eyebrow>{c.eyebrow}</Eyebrow>
      <p className={styles.p} style={{ margin: 0 }}>{fill(c.intro, values)}</p>
      <label className={styles.visuallyHidden} htmlFor={`notice-${work.id}`}>{c.eyebrow}</label>
      <textarea id={`notice-${work.id}`} className={cx(styles.input, styles.noticeBox)} rows={12} value={text} onChange={(e) => setText(e.target.value)} />
      <div className={styles.row} style={{ gap: 8 }}>
        <button
          type="button"
          className={cx(styles.btn, styles.btnGhost)}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? c.copied : c.copy}
        </button>
      </div>
      <p className={cx(styles.small)} style={{ margin: 0 }}>{fill(c.sendTo, values)}</p>
      <p className={cx(styles.small, styles.muted)} style={{ margin: 0 }}>{fill(c.evidence, values)}</p>
      <p className={styles.previewNote}>{c.previewOnly}</p>
    </div>
  );
}
