"use client";

// Subscribe to an artist. Watching needs no account; subscribing asks a visitor for a free
// account (email only), then their new clips lead Discover. Not live: UI only.

import { useState } from "react";
import styles from "./pilot.module.css";
import { content, fill } from "./content";
import { isMember, becomeMember, isSubscribed, setSubscribed, type Artist } from "./mock-data";
import { cx } from "./ui";

export default function Subscribe({ artist, primary, named, block }: { artist: Artist; primary?: boolean; named?: boolean; block?: boolean }) {
  const c = content.subscribe;
  const first = artist.name.split(" ")[0];
  const [on, setOn] = useState(isSubscribed(artist.handle));
  const [gate, setGate] = useState(false);

  function toggle() {
    if (on) { setSubscribed(artist.handle, false); setOn(false); return; }
    if (!isMember()) { setGate(true); return; }
    setSubscribed(artist.handle, true); setOn(true);
  }
  function join() {
    becomeMember();
    setSubscribed(artist.handle, true);
    setOn(true);
    setGate(false);
  }

  return (
    <div className={styles.stack} style={{ gap: 10, maxWidth: 360 }}>
      <div className={styles.row} style={block ? { width: "100%" } : undefined}>
        <button
          type="button"
          className={cx(styles.btn, primary && !on ? styles.btnPrimary : styles.btnGhost, primary && styles.btnLg, block && styles.btnBlock)}
          aria-pressed={on}
          onClick={toggle}
        >
          {on ? c.on : named ? fill(c.buttonTo, { first }) : c.button}
        </button>
      </div>
      {gate && !on && (
        <div className={cx(styles.card, styles.cardLine, styles.stack)} style={{ gap: 8, padding: 16 }}>
          <p className={styles.h3} style={{ fontSize: 17, margin: 0 }}>{fill(c.gateTitle, { first })}</p>
          <p className={cx(styles.p, styles.small)}>{c.gateBody}</p>
          <div className={styles.row}>
            <button type="button" className={cx(styles.btn, styles.btnGhost)} onClick={join}>{c.join}</button>
            <button type="button" className={styles.textButton} onClick={() => setGate(false)}>{c.notNow}</button>
          </div>
          <p className={styles.previewNote}>{c.previewOnly}</p>
        </div>
      )}
      {on && (
        <>
          <p className={cx(styles.p, styles.small)}>{fill(c.done, { first })}</p>
          <p className={styles.previewNote}>{c.previewOnly}</p>
        </>
      )}
    </div>
  );
}
