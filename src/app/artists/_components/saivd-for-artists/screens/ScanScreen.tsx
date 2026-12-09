"use client";

// 2b. QR SCAN: what a viewer sees after scanning a clip's Saivd QR code.
// The registered clip opens in the Saivd player, with the verification window over the lower part.
// From the window the viewer can follow the thread to the artist's page and the rest of Saivd for Artists.
// Playing the clip tucks the window back into the credit line under the clip; tapping the credit line opens it again.

import { useState } from "react";
import styles from "../pilot.module.css";
import { content, fill } from "../content";
import type { Artist } from "../mock-data";
import { getWork } from "../mock-data";
import VerifyWindow, { CreditLine } from "../VerifyWindow";
import { Shell, PlayIcon, cx } from "../ui";

export default function ScanScreen({ artist, fromWorkId }: { artist: Artist; fromWorkId: string }) {
  const c = content.verify;
  const found = getWork(fromWorkId);
  const work = found && found.artistHandle === artist.handle ? found : undefined;
  const [open, setOpen] = useState(true);
  const [playing, setPlaying] = useState(false);

  return (
    <Shell active="discover">
      <section className={cx(styles.dark, styles.section)}>
        <div className={styles.container}>
          <div className={styles.scanStage}>
            <div className={styles.playerStage} style={{ borderRadius: "var(--radius-lg)", overflow: "hidden" }}>
              <div className={cx(styles.player, styles.playerRing, styles.stripes, styles.playerWide)}>
                {work && (
                  <>
                    <span className={styles.playerFile}>{work.fileName}</span>
                    {!playing && (
                      <button type="button" className={styles.playButton} onClick={() => { setPlaying(true); setOpen(false); }} aria-label={fill(content.work.play, { title: work.title })}>
                        <PlayIcon size={30} color="#0F2E3F" />
                      </button>
                    )}
                    <span className={styles.playerDur}>{work.duration}</span>
                    <span className={styles.playerProgress}>
                      <i style={{ width: playing ? "38%" : "0%" }} />
                    </span>
                  </>
                )}
              </div>
              {work && <CreditLine work={work} artist={artist} onOpen={() => setOpen(true)} />}
              {open && <VerifyWindow work={work} artist={artist} onClose={work ? () => setOpen(false) : undefined} />}
            </div>
            <h1 className={styles.visuallyHidden}>{work ? work.title : c.missTitle}</h1>
            <p className={styles.previewNote} style={{ marginTop: 12, textAlign: "center" }}>{c.playerNote}</p>
          </div>
        </div>
      </section>
    </Shell>
  );
}
