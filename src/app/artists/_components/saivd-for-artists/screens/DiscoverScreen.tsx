"use client";

// 5. DISCOVERY HUB: watch first. Latest registered clips, then the artists, then a quieter
// section for artists who want to join. For the pilot this is a hand-picked list; ranking comes later.

import { useState } from "react";
import styles from "../pilot.module.css";
import { content, fill } from "../content";
import { routes } from "../helpers";
import { artists, works, getArtist, getWorksBy, getSubscriptions } from "../mock-data";
import { Shell, Eyebrow, Avatar, BadgeDisc, WorkCard, cx } from "../ui";
import { SaivdSearchIcon } from "../Logo";

export default function DiscoverScreen() {
  const c = content.discover;
  const [filter, setFilter] = useState<string>("all");
  const [query, setQuery] = useState("");

  const disciplines = Array.from(new Set(artists.map((a) => a.discipline)));
  const subs = getSubscriptions();
  const subClips = [...works]
    .filter((w) => subs.includes(w.artistHandle))
    .sort((a, b) => b.registeredIso.localeCompare(a.registeredIso))
    .slice(0, 4);
  const q = query.trim().toLowerCase();
  const shown = artists.filter(
    (a) => (filter === "all" || a.discipline === filter) && (!q || a.name.toLowerCase().includes(q))
  );
  const clips = [...works]
    .sort((a, b) => b.registeredIso.localeCompare(a.registeredIso))
    .filter((w) => {
      const a = getArtist(w.artistHandle);
      if (!a || (filter !== "all" && a.discipline !== filter)) return false;
      return !q || w.title.toLowerCase().includes(q) || a.name.toLowerCase().includes(q);
    });

  return (
    <Shell active="discover">
      <section className={styles.dark}>
        <div className={styles.container}>
          <div className={cx(styles.hubHero, styles.hubHeroRow)}>
            <div className={styles.stack} style={{ gap: 18, flex: "1 1 420px", minWidth: 0 }}>
              <Eyebrow>{c.eyebrow}</Eyebrow>
              <h1 className={styles.h1}>
                {c.title} <span className={styles.hl}>{c.titleHighlight}</span>
              </h1>
              <p className={styles.lede}>{c.intro}</p>
            </div>
            <div className={styles.hubStamp}>
              <span className={styles.certSeal}>
                <BadgeDisc size={120} label={c.stampLabel} />
                <span className={styles.certSealLabel}>{c.stampLabel}</span>
              </span>
              <p className={styles.hubStampNote}>{c.stampNote}</p>
            </div>
          </div>
        </div>
      </section>

      <section className={cx(styles.section, styles.sectionAlt)}>
        <div className={cx(styles.container, styles.stack)} style={{ gap: 28 }}>
          <div className={styles.filters}>
            <div className={styles.chips} role="group" aria-label="Filter by style">
              {["all", ...disciplines].map((d) => (
                <button key={d} type="button" className={cx(styles.chip, filter === d && styles.chipOn)} aria-pressed={filter === d} onClick={() => setFilter(d)}>
                  {d === "all" ? c.all : d}
                </button>
              ))}
            </div>
            <label className={styles.search}>
              <SaivdSearchIcon className={styles.libSearchIcon} size={22} />
              <span className={styles.visuallyHidden}>{c.search}</span>
              <input
                className={styles.searchInput}
                type="search"
                placeholder={c.search}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>

          {subClips.length > 0 && (
            <>
              <h2 className={styles.h2} style={{ margin: 0 }}>{c.subsTitle}</h2>
              <div className={styles.grid}>
                {subClips.map((w) => (
                  <WorkCard key={w.id} work={w} showArtist />
                ))}
              </div>
            </>
          )}
          <h2 className={styles.h2} style={{ margin: subClips.length > 0 ? "24px 0 0" : 0 }}>{c.latestTitle}</h2>
          {clips.length === 0 ? (
            <p className={styles.p}>{c.noClips}</p>
          ) : (
            <div className={styles.grid}>
              {clips.map((w) => (
                <WorkCard key={w.id} work={w} showArtist />
              ))}
            </div>
          )}

          <h2 className={styles.h2} style={{ margin: "24px 0 0" }}>{c.artistsTitle}</h2>
          {shown.length === 0 ? (
            <p className={styles.p}>{c.empty}</p>
          ) : (
            <div className={styles.artistGrid}>
              {shown.map((a) => {
                const works = getWorksBy(a.handle);
                const cells = [0, 1, 2].map((i) => works[i]);
                return (
                  <a key={a.handle} href={routes.artist(a.handle)} className={styles.artistCard}>
                    <div className={styles.strip} aria-hidden="true">
                      {cells.map((w, i) => (
                        <span key={i} className={cx(styles.stripCell, w ? styles.stripes : styles.stripEmpty)}>
                          {w && <span className={styles.thumbDur}>{w.duration}</span>}
                        </span>
                      ))}
                    </div>
                    <div className={styles.artistCardBody}>
                      <div className={styles.row} style={{ gap: 12, flexWrap: "nowrap" }}>
                        <Avatar artist={a} />
                        <div style={{ minWidth: 0 }}>
                          <h2 className={styles.artistCardName}>{a.name}</h2>
                          <p className={cx(styles.small, styles.muted)} style={{ margin: 0 }}>{a.discipline} · {a.city}</p>
                        </div>
                      </div>
                      {works[0] && <p className={cx(styles.p, styles.small)}>{fill(c.latest, { title: works[0].title })}</p>}
                      <p className={styles.previewNote} style={{ color: "var(--steel-blue)" }}>{fill(c.clips, { count: works.length })}</p>
                    </div>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Sign-up comes second: a quiet section at the end, no lime button. */}
      <section className={styles.section}>
        <div className={cx(styles.container, styles.stack)} style={{ gap: 28 }}>
          <div className={styles.joinBand}>
            <BadgeDisc size={64} />
            <div className={styles.stack} style={{ gap: 10, flex: "1 1 320px", minWidth: 0 }}>
              <Eyebrow>{c.forArtists}</Eyebrow>
              <h2 className={styles.h2} style={{ margin: 0 }}>
                {c.joinTitle} <span className={styles.hl}>{c.joinHighlight}</span>
              </h2>
              <p className={styles.p} style={{ margin: 0 }}>{c.joinBody}</p>
            </div>
            <a href={routes.register} className={cx(styles.btn, styles.btnGhost, styles.btnLg)}>{c.joinCta}</a>
          </div>
          <div className={styles.stack} style={{ gap: 10, maxWidth: 760, borderTop: "1px solid var(--gray-300)", paddingTop: 24 }}>
            <Eyebrow>{c.reachEyebrow}</Eyebrow>
            <h3 className={styles.h3} style={{ margin: 0 }}>
              {c.reachTitle} <span className={styles.hl}>{c.reachHighlight}</span>
            </h3>
            <p className={styles.p}>{c.reachBody}</p>
            <p className={cx(styles.p, styles.muted)}>{c.reachShare}</p>
          </div>
        </div>
      </section>
    </Shell>
  );
}
