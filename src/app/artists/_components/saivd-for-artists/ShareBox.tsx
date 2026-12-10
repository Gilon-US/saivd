"use client";

// Share on the work page. Anyone sees the button.
// - Visitors are asked to make a free member account: watch and share only, no registering work,
//   with a one-time ID check so every share has a real person behind it.
// - Members share the clip to their own page. That page links to the registered clip; nothing is
//   copied, so the record, the stamp, the credit and licensing stay with the artist.
// Not live: accounts, ID checks and sharing are UI only.

import { useState } from "react";
import styles from "./pilot.module.css";
import { content, fill } from "./content";
import { routes } from "./helpers";
import { currentArtistHandle, hasReshared, addReshare, type Work, type Artist } from "./mock-data";
import { CheckDisc, cx } from "./ui";

type Viewer = "visitor" | "member";

export default function ShareBox({ work, artist }: { work: Work; artist: Artist }) {
  const c = content.work;
  const [viewer, setViewer] = useState<Viewer>("visitor");
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(hasReshared(currentArtistHandle, work.id));
  const own = work.artistHandle === currentArtistHandle;

  function share() {
    addReshare(currentArtistHandle, work.id);
    setDone(true);
  }

  return (
    <div className={cx(styles.card, styles.cardLine, styles.stack)} style={{ gap: 14 }}>
      <div className={styles.chips} role="group" aria-label={c.reshareAs}>
        <span className={styles.previewNote} style={{ alignSelf: "center" }}>{c.reshareAs}</span>
        {(["visitor", "member"] as Viewer[]).map((v) => (
          <button key={v} type="button" className={cx(styles.chip, viewer === v && styles.chipOn)} aria-pressed={viewer === v} onClick={() => { setViewer(v); setOpen(false); }}>
            {v === "visitor" ? c.reshareAsVisitor : c.reshareAsMember}
          </button>
        ))}
      </div>

      {!work.reshare ? (
        <p className={cx(styles.p, styles.small, styles.muted)}>{fill(c.reshareOff, { artist: artist.name })}</p>
      ) : viewer === "visitor" ? (
        !open ? (
          <div className={styles.row}>
            <button type="button" className={cx(styles.btn, styles.btnGhost)} onClick={() => setOpen(true)}>{c.shareButton}</button>
          </div>
        ) : (
          <div className={styles.stack} style={{ gap: 10 }}>
            <p className={styles.h3} style={{ fontSize: 17, margin: 0 }}>{fill(c.shareGateTitle, { artist: artist.name })}</p>
            <p className={cx(styles.p, styles.small)}>{c.shareGateBody}</p>
            <div className={styles.row}>
              <button type="button" className={cx(styles.btn, styles.btnGhost)} onClick={() => { setViewer("member"); setOpen(false); }}>{c.shareGateJoin}</button>
              <button type="button" className={styles.textButton}>{c.shareGateSignIn}</button>
            </div>
            <a href={routes.register} className={cx(styles.small)}>{c.shareGateArtist} →</a>
          </div>
        )
      ) : own ? (
        <p className={cx(styles.p, styles.small, styles.muted)}>{c.reshareOwn}</p>
      ) : done ? (
        <div className={styles.stack} style={{ gap: 8 }}>
          <div className={styles.success} role="status">
            <CheckDisc />
            <span>{c.reshared}</span>
          </div>
          <p className={cx(styles.p, styles.small, styles.muted)}>{fill(c.reshareHow, { artist: artist.name })}</p>
          <a href={routes.artist(currentArtistHandle)} className={styles.small}>{c.yourPage} →</a>
        </div>
      ) : (
        <div className={styles.stack} style={{ gap: 8 }}>
          <div className={styles.row}>
            <button type="button" className={cx(styles.btn, styles.btnGhost)} onClick={share}>{c.reshareButton}</button>
          </div>
          <p className={cx(styles.p, styles.small, styles.muted)}>{fill(c.reshareHow, { artist: artist.name })}</p>
        </div>
      )}

      <p className={styles.previewNote}>{c.resharePreview}</p>
    </div>
  );
}
