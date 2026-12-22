"use client";

// 5. DISCOVERY HUB: watch first. Latest registered clips, then the artists, then a quieter
// section for artists who want to join. For the pilot this is a hand-picked list; ranking comes later.

import { useState } from "react";
import styles from "../pilot.module.css";
import { content, fill } from "../content";
import {
  CONTENT_CATEGORIES,
  isContentCategorySlug,
  type ContentCategorySlug,
} from "../contentCategories";
import { routes } from "../helpers";
import { artists, works, getArtist, getWorksBy, getSubscriptions } from "../mock-data";
import { Shell, Eyebrow, Avatar, BadgeDisc, WorkCard, cx } from "../ui";
import { SaivdSearchIcon } from "../Logo";

type CategoryFilter = "all" | ContentCategorySlug;
type DiscoverSort = "watermarked" | "registered";

export default function DiscoverScreen() {
  const c = content.discover;
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [sort, setSort] = useState<DiscoverSort>("watermarked");
  const [query, setQuery] = useState("");

  const subs = getSubscriptions();
  const q = query.trim().toLowerCase();

  const matchesCategory = (category: ContentCategorySlug) =>
    filter === "all" || category === filter;

  const sortKey = (w: (typeof works)[number]) =>
    sort === "watermarked" ? w.watermarkedIso : w.registeredIso;

  const clips = [...works]
    .filter((w) => {
      if (!matchesCategory(w.category)) return false;
      const a = getArtist(w.artistHandle);
      if (!a) return false;
      return !q || w.title.toLowerCase().includes(q) || a.name.toLowerCase().includes(q);
    })
    .sort((a, b) => sortKey(b).localeCompare(sortKey(a)));

  const subClips = [...works]
    .filter((w) => subs.includes(w.artistHandle) && matchesCategory(w.category))
    .sort((a, b) => sortKey(b).localeCompare(sortKey(a)))
    .slice(0, 4);

  const shown = artists.filter((a) => {
    if (q && !a.name.toLowerCase().includes(q)) return false;
    if (filter === "all") return true;
    return getWorksBy(a.handle).some((w) => w.category === filter);
  });

  const setFilterFromChip = (value: string) => {
    if (value === "all") {
      setFilter("all");
      return;
    }
    if (isContentCategorySlug(value)) setFilter(value);
  };

  return (
    <Shell active="discover" showMockBanner={false}>
      <section className={styles.dark}>
        <div className={styles.container}>
          <div className={cx(styles.hubHero, styles.hubHeroRow)}>
            <div className={styles.stack} style={{ gap: 18, flex: "1 1 420px", minWidth: 0 }}>
              <div>
                <Eyebrow>{c.eyebrow}</Eyebrow>
                <h1 className={styles.h1}>
                  {c.title} <span className={styles.hl}>{c.titleHighlight}</span>
                </h1>
              </div>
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
            <div className={styles.chips} role="group" aria-label={c.filterByCategory}>
              <button
                type="button"
                className={cx(styles.chip, filter === "all" && styles.chipOn)}
                aria-pressed={filter === "all"}
                onClick={() => setFilter("all")}
              >
                {c.all}
              </button>
              {CONTENT_CATEGORIES.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  className={cx(styles.chip, filter === cat.slug && styles.chipOn)}
                  aria-pressed={filter === cat.slug}
                  onClick={() => setFilterFromChip(cat.slug)}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <div className={styles.filterTools}>
              <label className={styles.discoverSort}>
                <span className={styles.visuallyHidden}>{c.sortLabel}</span>
                <select
                  className={styles.discoverSortSelect}
                  value={sort}
                  onChange={(e) =>
                    setSort(e.target.value === "registered" ? "registered" : "watermarked")
                  }
                  aria-label={c.sortLabel}
                >
                  <option value="watermarked">{c.sortWatermarked}</option>
                  <option value="registered">{c.sortRegistered}</option>
                </select>
              </label>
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
          </div>

          {subClips.length > 0 && (
            <>
              <h2 className={styles.h2} style={{ margin: 0 }}>
                {c.subsTitle}
              </h2>
              <div className={styles.grid}>
                {subClips.map((w) => (
                  <WorkCard key={w.id} work={w} showArtist />
                ))}
              </div>
            </>
          )}
          <h2 className={styles.h2} style={{ margin: subClips.length > 0 ? "24px 0 0" : 0 }}>
            {c.latestTitle}
          </h2>
          {clips.length === 0 ? (
            <p className={styles.p}>{c.noClips}</p>
          ) : (
            <div className={styles.grid}>
              {clips.map((w) => (
                <WorkCard key={w.id} work={w} showArtist />
              ))}
            </div>
          )}

          <h2 className={styles.h2} style={{ margin: "24px 0 0" }}>
            {c.artistsTitle}
          </h2>
          {shown.length === 0 ? (
            <p className={styles.p}>{c.empty}</p>
          ) : (
            <div className={styles.artistGrid}>
              {shown.map((a) => {
                const artistWorks = getWorksBy(a.handle).filter(
                  (w) => filter === "all" || w.category === filter,
                );
                const cells = [0, 1, 2].map((i) => artistWorks[i]);
                return (
                  <div key={a.handle} className={styles.artistCard}>
                    <div className={styles.strip} aria-hidden="true">
                      {cells.map((w, i) => (
                        <span
                          key={i}
                          className={cx(styles.stripCell, w ? styles.stripes : styles.stripEmpty)}
                        >
                          {w && <span className={styles.thumbDur}>{w.duration}</span>}
                        </span>
                      ))}
                    </div>
                    <div className={styles.artistCardBody}>
                      <div className={styles.row} style={{ gap: 12, flexWrap: "nowrap" }}>
                        <Avatar artist={a} />
                        <div style={{ minWidth: 0 }}>
                          <h2 className={styles.artistCardName}>{a.name}</h2>
                          <p className={cx(styles.small, styles.muted)} style={{ margin: 0 }}>
                            {a.discipline} · {a.city}
                          </p>
                        </div>
                      </div>
                      {artistWorks[0] && (
                        <p className={cx(styles.p, styles.small)}>
                          {fill(c.latest, { title: artistWorks[0].title })}
                        </p>
                      )}
                      <p className={styles.previewNote} style={{ color: "var(--steel-blue)" }}>
                        {fill(c.clips, { count: artistWorks.length })}
                      </p>
                    </div>
                  </div>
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
              <div>
                <Eyebrow>{c.forArtists}</Eyebrow>
                <h2 className={styles.h2} style={{ margin: 0 }}>
                  {c.joinTitle} <span className={styles.hl}>{c.joinHighlight}</span>
                </h2>
              </div>
              <p className={styles.p} style={{ margin: 0 }}>
                {c.joinBody}
              </p>
            </div>
            <a href={routes.bind} className={cx(styles.btn, styles.btnGhost, styles.btnLg)}>
              {c.joinCta}
            </a>
          </div>
          <div
            className={styles.stack}
            style={{
              gap: 10,
              maxWidth: 760,
              borderTop: "1px solid var(--gray-300)",
              paddingTop: 24,
            }}
          >
            <div>
              <Eyebrow>{c.reachEyebrow}</Eyebrow>
              <h3 className={styles.h3} style={{ margin: 0 }}>
                {c.reachTitle} <span className={styles.hl}>{c.reachHighlight}</span>
              </h3>
            </div>
            <p className={styles.p}>{c.reachBody}</p>
            <p className={cx(styles.p, styles.muted)}>{c.reachShare}</p>
          </div>
        </div>
      </section>
    </Shell>
  );
}
