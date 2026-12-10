"use client";

// 1b. LICENSING PAGE: opened from "License this clip" on a work page.
// Licensing is optional for artists. During the pilot, requesting a license needs a free
// account; visitors see a sign-up prompt instead of the request form. The request form ends
// with a required acknowledgement that a request isn't a license.
//
// The "Preview as" switch is for the mockup only. In the live app it comes from whether
// the viewer is signed in, and the switch goes away.

import { useState, type FormEvent } from "react";
import styles from "../pilot.module.css";
import { content, fill } from "../content";
import { routes, formatPrice } from "../helpers";
import { getArtist, getWork, licenseOptions } from "../mock-data";
import { Shell, Eyebrow, WorkThumb, CheckDisc, NotFound, cx } from "../ui";

type Viewer = "visitor" | "member";

export default function LicenseScreen({ id }: { id: string }) {
  const work = getWork(id);
  const artist = work ? getArtist(work.artistHandle) : undefined;
  const c = content.license;

  const [viewer, setViewer] = useState<Viewer>("visitor");
  const [optionId, setOptionId] = useState(licenseOptions[0].id);
  const [step, setStep] = useState<"pick" | "form" | "sent">("pick");

  if (!work || !artist) return <NotFound what="Clip" />;
  const option = licenseOptions.find((o) => o.id === optionId) ?? licenseOptions[0];

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setStep(step === "pick" ? "form" : "sent");
  }

  return (
    <Shell>
      <section className={styles.section}>
        <div className={cx(styles.container, styles.stack)} style={{ gap: 24, maxWidth: 640 }}>
          <nav className={styles.crumbs} aria-label="Breadcrumb">
            <a href={routes.work(work.id)}>← {c.back}</a>
          </nav>

          <div className={styles.row} style={{ gap: 16, flexWrap: "nowrap", alignItems: "center" }}>
            <div style={{ width: 88, flex: "none" }}>
              <WorkThumb work={work} />
            </div>
            <div style={{ minWidth: 0 }}>
              <Eyebrow>{c.eyebrow}</Eyebrow>
              <h1 className={styles.h3} style={{ margin: "6px 0 2px" }}>{work.title}</h1>
              <p className={cx(styles.small, styles.muted)} style={{ margin: 0 }}>
                {artist.name} · {work.recordId}
              </p>
            </div>
          </div>

          {!work.licensing ? (
            <p className={styles.p}>{fill(c.closed, { artist: artist.name })}</p>
          ) : (
            <>
              <div className={styles.chips} role="group" aria-label={c.previewAs}>
                <span className={styles.previewNote} style={{ alignSelf: "center" }}>{c.previewAs}</span>
                {(["visitor", "member"] as Viewer[]).map((v) => (
                  <button key={v} type="button" className={cx(styles.chip, viewer === v && styles.chipOn)} aria-pressed={viewer === v} onClick={() => { setViewer(v); setStep("pick"); }}>
                    {v === "visitor" ? c.asVisitor : c.asMember}
                  </button>
                ))}
              </div>

              {viewer === "visitor" ? (
                <div className={cx(styles.card, styles.cardTint)}>
                  <h2 className={styles.h3}>{c.gateTitle}</h2>
                  <p className={cx(styles.p, styles.small)}>{fill(c.gateBody, { artist: artist.name })}</p>
                  <div className={styles.row}>
                    <button type="button" className={cx(styles.btn, styles.btnPrimary, styles.btnLg)} onClick={() => { setViewer("member"); setStep("pick"); }}>{c.gateJoin}</button>
                    <button type="button" className={cx(styles.btn, styles.btnGhost, styles.btnLg)}>{c.gateSignIn}</button>
                  </div>
                  <p className={styles.previewNote}>{c.previewOnly}</p>
                </div>
              ) : step === "sent" ? (
                <div className={cx(styles.card, styles.cardTint)}>
                  <div className={styles.success} role="status">
                    <CheckDisc />
                    <span>{fill(c.sent, { artist: artist.name })}</span>
                  </div>
                  <p className={styles.previewNote}>{c.previewOnly}</p>
                </div>
              ) : (
                <form onSubmit={onSubmit} className={cx(styles.card, styles.cardTint)}>
                  <p className={cx(styles.p, styles.small)}>{fill(c.intro, { artist: artist.name })}</p>
                  <fieldset className={styles.options}>
                    <legend className={styles.visuallyHidden}>{c.eyebrow}</legend>
                    {licenseOptions.map((o) => (
                      <label key={o.id} className={styles.option}>
                        <input type="radio" name="license" value={o.id} checked={optionId === o.id} onChange={() => setOptionId(o.id)} />
                        <span className={styles.optionLabel}>{o.label}</span>
                        <span className={styles.optionPrice}>{formatPrice(o.priceUsd)}</span>
                        <span className={styles.optionDetail}>{o.detail}</span>
                      </label>
                    ))}
                  </fieldset>

                  {step === "form" && (
                    <div className={styles.stack} style={{ gap: 12 }}>
                      <p className={styles.h3} style={{ fontSize: 17 }}>{c.formTitle}</p>
                      <label className={styles.field}>
                        <span className={styles.label}>{c.name}</span>
                        <input className={styles.input} name="name" autoComplete="name" required />
                      </label>
                      <label className={styles.field}>
                        <span className={styles.label}>{c.company}</span>
                        <input className={styles.input} name="company" autoComplete="organization" />
                      </label>
                      <label className={styles.field}>
                        <span className={styles.label}>{c.use}</span>
                        <textarea className={styles.input} name="use" rows={3} />
                      </label>
                      <label className={styles.checkboxRow}>
                        <input type="checkbox" name="ack" required />
                        <span className={styles.small}>{fill(c.ack, { artist: artist.name })}</span>
                      </label>
                    </div>
                  )}

                  <button type="submit" className={cx(styles.btn, styles.btnPrimary, styles.btnLg, styles.btnBlock)}>
                    {step === "form" ? c.send : fill(c.button, { price: formatPrice(option.priceUsd) })}
                  </button>
                  <p className={styles.previewNote}>{c.previewOnly}</p>
                </form>
              )}
            </>
          )}
        </div>
      </section>
    </Shell>
  );
}
