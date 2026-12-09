"use client";

// 1. WORK PAGE: the screen everything points to. The clip, its registration record,
// where to see more from the artist, a link to licensing (only if offered), and a way to report a copy.

import { useState, type FormEvent } from "react";
import styles from "../pilot.module.css";
import { content, fill } from "../content";
import { routes, copyText, publicOrigin } from "../helpers";
import { getArtist, getWork, getWorksBy, getPublicChannels } from "../mock-data";
import ShareBox from "../ShareBox";
import Subscribe from "../Subscribe";
import VerifyWindow, { CreditLine } from "../VerifyWindow";
import { Shell, RegisteredBar, RegistrationCertificate, WorkCard, PlayIcon, CheckDisc, NotFound, cx } from "../ui";

export default function WorkScreen({ id }: { id: string }) {
  const work = getWork(id);
  const artist = work ? getArtist(work.artistHandle) : undefined;
  const c = content.work;

  const [playing, setPlaying] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false); // Tapping the credit line opens the Saivd verification window
  const [copied, setCopied] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportSent, setReportSent] = useState(false);

  if (!work || !artist) return <NotFound what="Clip" />;

  const more = getWorksBy(artist.handle).filter((w) => w.id !== work.id).slice(0, 3);
  const shareUrl = publicOrigin + routes.work(work.id);
  const first = artist.name.split(" ")[0];
  const socials = getPublicChannels(artist.handle);

  function onCopy() {
    copyText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  function onReport(e: FormEvent) {
    e.preventDefault();
    setReportSent(true);
    setReportOpen(false);
  }

  return (
    <Shell>
      <section className={styles.section}>
        <div className={styles.container}>
          <nav className={styles.crumbs} aria-label="Breadcrumb">
            <a href={routes.discover}>{c.breadcrumbHome}</a>
            <span aria-hidden="true">/</span>
            <a href={routes.artist(artist.handle)}>{artist.name}</a>
          </nav>

          <div className={styles.workLayout}>
            {/* Left: player, title, artist, share */}
            <div className={styles.stack} style={{ gap: 20 }}>
              <div>
                <div className={styles.playerStage}>
                  <div className={cx(styles.player, styles.playerRing, styles.stripes, styles.playerWide)}>{/* The Saivd player is always landscape */}
                    <span className={styles.playerFile}>{work.fileName}</span>
                    {!playing && (
                      <button type="button" className={styles.playButton} onClick={() => setPlaying(true)} aria-label={fill(c.play, { title: work.title })}>
                        <PlayIcon size={30} color="#0F2E3F" />
                      </button>
                    )}
                    <span className={styles.playerDur}>{work.duration}</span>
                    <span className={styles.playerProgress}>
                      <i style={{ width: playing ? "38%" : "0%" }} />
                    </span>
                  </div>
                  <CreditLine work={work} artist={artist} onOpen={() => setVerifyOpen(true)} />
                  {verifyOpen && <VerifyWindow work={work} artist={artist} onClose={() => setVerifyOpen(false)} />}
                </div>
                <RegisteredBar work={work} artist={artist} />
              </div>

              <h1 className={styles.h1Work}>{work.title}</h1>
              {work.description && <p className={styles.p}>{work.description}</p>}

              <div className={styles.row} style={{ justifyContent: "space-between", alignItems: "center" }}>
                {socials.length > 0 ? (
                  <div className={styles.row} style={{ gap: 8, alignItems: "center" }}>
                    <span className={cx(styles.small, styles.muted)}>{fill(c.findOn, { first })}</span>
                    {/* Sample links. Live, these go to the artist's connected accounts. */}
                    {socials.map((s) => (
                      <a key={s.id} href="#" className={styles.socialLink}>{s.name}</a>
                    ))}
                  </div>
                ) : (
                  <span />
                )}
                <button type="button" className={cx(styles.btn, styles.btnGhost)} onClick={onCopy} aria-live="polite">
                  {copied ? c.copied : c.copyLink}
                </button>
              </div>

              <Subscribe artist={artist} named />
              <ShareBox work={work} artist={artist} />
            </div>

            {/* Right: the registration record, where to see more, and the way into licensing */}
            <aside className={styles.stack} style={{ gap: 24 }}>
              <RegistrationCertificate work={work} artist={artist} verified>
                <p className={styles.certNote}>{fill(c.recordScope, { first })}</p>
                <div className={styles.certActions}>
                  <a href={routes.artist(artist.handle)}>{fill(c.seeAll, { artist: artist.name })} →</a>
                  {/* Licensing is optional per clip. Only clips the artist offers show the link. */}
                  {work.licensing && (
                    <a href={routes.license(work.id)} className={cx(styles.btn, styles.btnGhost, styles.btnLg, styles.btnBlock)}>
                      {c.licenseLink}
                    </a>
                  )}
                </div>
              </RegistrationCertificate>

              <div className={styles.stack} style={{ gap: 12 }}>
                {reportSent ? (
                  <>
                    <div className={styles.success} role="status">
                      <CheckDisc />
                      <span>{fill(c.reportSent, { artist: artist.name })}</span>
                    </div>
                    <p className={styles.previewNote}>{c.previewOnly}</p>
                  </>
                ) : !reportOpen ? (
                  <button type="button" className={styles.textButton} onClick={() => setReportOpen(true)}>
                    {c.reportLink}
                  </button>
                ) : (
                  <form className={cx(styles.card, styles.cardLine)} onSubmit={onReport}>
                    <p className={styles.h3} style={{ fontSize: 17 }}>{c.reportTitle}</p>
                    <label className={styles.field}>
                      <span className={styles.label}>{c.reportUrl}</span>
                      <input className={styles.input} name="url" type="url" placeholder="https://" required />
                    </label>
                    <label className={styles.field}>
                      <span className={styles.label}>{c.reportWhere}</span>
                      <select className={styles.input} name="where" defaultValue={c.reportWhereOptions[0]}>
                        {c.reportWhereOptions.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    </label>
                    <label className={styles.field}>
                      <span className={styles.label}>{c.reportNote}</span>
                      <textarea className={styles.input} name="note" rows={3} />
                    </label>
                    <div className={styles.row}>
                      <button type="submit" className={cx(styles.btn, styles.btnGhost)}>{c.reportSend}</button>
                      <button type="button" className={styles.textButton} onClick={() => setReportOpen(false)}>{c.reportCancel}</button>
                    </div>
                    <p className={styles.previewNote}>{c.previewOnly}</p>
                  </form>
                )}
              </div>
            </aside>
          </div>
        </div>
      </section>

      {more.length > 0 && (
        <section className={cx(styles.section, styles.sectionAlt)}>
          <div className={cx(styles.container, styles.stack)} style={{ gap: 24 }}>
            <h2 className={styles.h2}>{fill(c.moreFrom, { artist: artist.name })}</h2>
            <div className={styles.grid}>
              {more.map((w) => (
                <WorkCard key={w.id} work={w} />
              ))}
            </div>
          </div>
        </section>
      )}
    </Shell>
  );
}
