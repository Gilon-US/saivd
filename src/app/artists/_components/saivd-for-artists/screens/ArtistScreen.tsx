"use client";

// 2. ARTIST PAGE: the link artists share. Their profile and a grid of their registered work.
// When a viewer scans a clip's QR code they land here with ?from=<clip id>, which opens
// the clip in the Saivd player with the verification window instead (ScanScreen).

import { useState } from "react";
import styles from "../pilot.module.css";
import { content, fill } from "../content";
import { routes, formatMonth, copyText, publicOrigin } from "../helpers";
import { getArtist, getWorksBy, getResharesBy } from "../mock-data";
import Subscribe from "../Subscribe";
import ScanScreen from "./ScanScreen";
import { Shell, Eyebrow, Avatar, WorkCard, BadgeDisc, NotFound, cx } from "../ui";

export default function ArtistScreen({ handle, fromWorkId }: { handle: string; fromWorkId?: string }) {
  const artist = getArtist(handle);
  const [copied, setCopied] = useState(false);
  const c = content.artist;

  if (!artist) return <NotFound what="Artist" />;
  // A QR scan opens the clip in the Saivd player with the verification window (2b).
  if (fromWorkId) return <ScanScreen artist={artist} fromWorkId={fromWorkId} />;
  const works = getWorksBy(artist.handle);
  const first = artist.name.split(" ")[0];

  function onShare() {
    copyText(publicOrigin + routes.artist(handle));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Shell active="discover">

      <section className={styles.band}>
        <div className={styles.container}>
          {/* Grid: the photo sits level with the name, the bio link sits under the photo,
              and both actions share one width. */}
          <div className={styles.profileHead}>
            <div className={styles.profilePhoto}>
              <Avatar artist={artist} large />
            </div>
            <div className={styles.profileName}>
              <p className={styles.mono} style={{ color: "var(--lime)", margin: 0, fontWeight: 600 }}>
                {artist.discipline} · {artist.city}
              </p>
              <h1 className={styles.h1} style={{ color: "var(--lime)" }}>{artist.name}</h1>
            </div>
            {artist.about && (
              <div className={styles.profileBioLink}>
                <button type="button" className={styles.textButton} style={{ color: "var(--ink)" }} onClick={() => document.getElementById("about")?.scrollIntoView({ behavior: "smooth" })}>
                  {fill(c.aboutLink, { first })} ↓
                </button>
              </div>
            )}
            <div className={styles.profileText}>
              <p className={styles.lede}>{artist.bio}</p>
              {/* The numbers, each after a thin vertical line, kept small: the artist is the subject */}
              <dl className={styles.profileStats}>
                <div className={styles.profileStat}>
                  <dt className={styles.profileStatLabel}>{c.statClips}</dt>
                  <dd className={styles.profileStatNum}>{works.length}</dd>
                </div>
                <div className={styles.profileStat}>
                  <dt className={styles.profileStatLabel}>{c.statSince}</dt>
                  <dd className={styles.profileStatNum}>{formatMonth(artist.joinedIso)}</dd>
                </div>
              </dl>
              <div className={styles.row} style={{ gap: 12, alignItems: "center", margin: 0, color: "var(--mist-100)", fontSize: 14 }}>
                <BadgeDisc size={34} />
                <span>{fill(c.standing, { name: artist.name })}</span>
                <IdCheckedPill />
              </div>
            </div>
            {/* Lime is kept for one action per view: Subscribe here; on a scan it goes to "Watch the registered clip".
                The name is lime too, at Andrew's request (Dec 9). */}
            <div className={styles.profileActions}>
              <Subscribe artist={artist} primary block />
              <button type="button" className={cx(styles.btn, styles.btnGhost, styles.btnLg, styles.btnBlock)} onClick={onShare} aria-live="polite">
                {copied ? c.copied : c.share}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={cx(styles.container, styles.stack)} style={{ gap: 24 }}>
          <Eyebrow>{c.workEyebrow}</Eyebrow>
          {works.length === 0 ? (
            <p className={styles.p}>{c.empty}</p>
          ) : (
            <div className={styles.grid}>
              {works.map((w) => (
                <WorkCard key={w.id} work={w} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* The full bio, in the artist's own words */}
      {artist.about && (
        <section className={cx(styles.section, styles.sectionAlt)} id="about">
          <div className={cx(styles.container, styles.stack)} style={{ gap: 20, maxWidth: 760 }}>
            <Eyebrow>{fill(c.aboutEyebrow, { first })}</Eyebrow>
            <p className={styles.lede} style={{ margin: 0 }}>{artist.about.story}</p>
            <div className={styles.aboutGrid}>
              {artist.about.sections.map((sec) => (
                <div key={sec.title} className={styles.aboutBlock}>
                  <h2 className={styles.h3} style={{ margin: 0 }}>{sec.title}</h2>
                  <ul className={styles.aboutList}>
                    {sec.items.map((it) => <li key={it}>{it}</li>)}
                  </ul>
                </div>
              ))}
            </div>
            <p className={cx(styles.small, styles.muted)} style={{ margin: 0 }}>{fill(c.aboutNote, { first })}</p>
          </div>
        </section>
      )}

      {/* Clips this artist shared from other artists. Each links to the other artist's registered clip. */}
      {getResharesBy(artist.handle).length > 0 && (
        <section className={styles.section}>
          <div className={cx(styles.container, styles.stack)} style={{ gap: 16 }}>
            <Eyebrow>{fill(c.resharedEyebrow, { first: artist.name.split(" ")[0] })}</Eyebrow>
            <p className={cx(styles.p, styles.small, styles.muted)}>{c.resharedNote}</p>
            <div className={styles.grid}>
              {getResharesBy(artist.handle).map((w) => (
                <WorkCard key={w.id} work={w} showArtist />
              ))}
            </div>
          </div>
        </section>
      )}
    </Shell>
  );
}

// "ID checked" sits beside the standing line. What it means (and that it isn't live yet)
// opens on tap, so it doesn't crowd the profile.
function IdCheckedPill() {
  const c = content.artist;
  const [open, setOpen] = useState(false);
  return (
    <span className={styles.idWrap}>
      <button type="button" className={cx(styles.idPill, styles.idPillButton)} onClick={() => setOpen(!open)} aria-expanded={open}>
        {c.idChecked}
        <span className={styles.idInfo} aria-hidden="true">i</span>
      </button>
      {open && (
        <span className={styles.idPop} role="note">
          <span>{c.idNote}</span>
          <span className={styles.idPopRule} aria-hidden="true" />
          <span className={styles.small} style={{ color: "var(--mist-200)" }}>{c.idPreview}</span>
        </span>
      )}
    </span>
  );
}
