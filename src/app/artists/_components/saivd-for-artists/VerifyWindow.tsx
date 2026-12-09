"use client";

// The verification window the Saivd player opens over the lower part of the clip.
// It opens on its own when a viewer arrives by scanning a clip's QR code, and when they tap the
// credit line under the clip (CreditLine, below). Nothing sits on the clip itself. From here they can follow the thread: the artist's page, then the rest
// of Saivd for Artists. "Verified unaltered" is only shown for the clip Saivd itself serves.

import styles from "./pilot.module.css";
import { content, fill } from "./content";
import { routes, formatDate, formatTime } from "./helpers";
import type { Work, Artist } from "./mock-data";
import { Stamp } from "./Logo";
import { cx } from "./ui";

export default function VerifyWindow({ work, artist, onClose }: { work?: Work; artist: Artist; onClose?: () => void }) {
  const c = content.verify;
  const first = artist.name.split(" ")[0];

  return (
    <div className={cx(styles.dark, styles.verifyWindow)} role="dialog" aria-label={c.label}>
      {onClose && (
        <button type="button" className={styles.verifyClose} onClick={onClose} aria-label={c.hide}>×</button>
      )}
      {work ? (
        <>
          <div className={styles.row} style={{ gap: 12, flexWrap: "nowrap", alignItems: "center" }}>
            <Stamp size={44} label={c.label} />
            <div style={{ minWidth: 0 }}>
              <p className={styles.certSealLabel} style={{ margin: 0 }}>{c.label}</p>
              <p className={styles.verifyName}>{fill(c.registeredBy, { artist: artist.name })}</p>
              <p className={styles.verifyWhen}>
                {fill(c.when, { date: formatDate(work.registeredIso), time: formatTime(work.registeredIso), tz: content.dates.timeZoneLabel })}
              </p>
            </div>
          </div>
          <p className={styles.verifyNote}>{fill(c.note, { first })}</p>
          {/* Rights: what the artist stated when registering. Saivd doesn't check it. */}
          <div className={styles.verifyRights}>
            <p className={styles.certSealLabel} style={{ margin: 0, color: "var(--mist-200)" }}>{c.rightsLabel}</p>
            <p className={styles.verifyName} style={{ fontSize: 16 }}>
              {fill(c.rights, { year: work.registeredIso.slice(0, 4), holder: work.rightsHolder ?? artist.name })}
            </p>
            <p className={styles.verifyNote} style={{ fontSize: 13 }}>{fill(c.rightsNote, { first })}</p>
            {work.licensing && <a href={routes.license(work.id)}>{c.licenseLink}</a>}
          </div>
        </>
      ) : (
        <>
          <p className={styles.verifyName}>{c.missTitle}</p>
          <p className={styles.verifyNote}>{fill(c.missNote, { artist: artist.name })}</p>
        </>
      )}
      <p className={styles.certSealLabel} style={{ margin: "4px 0 0", color: "var(--mist-200)" }}>{c.follow}</p>
      <div className={styles.row} style={{ gap: 10, alignItems: "center" }}>
        <a href={routes.artist(artist.handle)} className={cx(styles.btn, styles.btnGhost)}>{fill(c.artistLink, { first })}</a>
        <a href={routes.discover} className={styles.verifyLink}>{c.explore} →</a>
      </div>
    </div>
  );
}

// The credit line: sits inside the player frame, under the clip, like a newspaper photo credit.
// Tapping it opens the verification window.
export function CreditLine({ work, artist, onOpen }: { work: Work; artist: Artist; onOpen: () => void }) {
  const c = content.verify;
  const credit = fill(work.kind === "image" ? c.creditPhoto : c.creditVideo, { artist: "\u0000" });
  const [before, after] = credit.split("\u0000");
  return (
    <button type="button" className={styles.creditLine} onClick={onOpen} aria-expanded={false} aria-label={c.show}>
      <Stamp size={20} />
      <span className={styles.creditText}>
        {before}<b>{artist.name}</b>{after} / {c.creditSource}
      </span>
      <span className={styles.creditMore}>
        {c.creditMore}
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 7.5 6 4l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
    </button>
  );
}
