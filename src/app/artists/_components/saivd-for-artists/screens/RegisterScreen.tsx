"use client";

// 3a. UPLOAD: choose a file, add details, register. Ends on the receipt.
// In the main repo this should extend the existing upload page (src/app/artists/upload)
// rather than replace it. See README.

import { useRef, useState, type DragEvent } from "react";
import styles from "../pilot.module.css";
import { content } from "../content";
import { routes, formatPrice } from "../helpers";
import { licenseOptions, sampleNewWorkId, currentArtistHandle, getArtist } from "../mock-data";
import { Shell, Eyebrow, RecordRows, Avatar, cx } from "../ui";

type Step = 0 | 1 | 2;

// The ID check happens once per account; in the preview it lasts for the session.
let idCheckedOnce = false;
let photoMatchedOnce = false;

export default function RegisterScreen({ onDone }: { onDone?: (href: string) => void }) {
  const c = content.register;
  const [step, setStep] = useState<Step>(0);
  const [fileName, setFileName] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [licensing, setLicensing] = useState(false); // Licensing is opt-in
  const [reshare, setReshare] = useState(true); // Resharing by ID-checked members is on unless the artist turns it off
  const [rightsHolder, setRightsHolder] = useState(getArtist(currentArtistHandle)?.name ?? "");
  const [rightsStated, setRightsStated] = useState(false); // The artist's own statement; never pre-ticked
  const [busy, setBusy] = useState(false);
  const [idChecked, setIdChecked] = useState(idCheckedOnce); // One-time ID check before the first registration
  const [idBusy, setIdBusy] = useState(false);
  const [photoState, setPhotoState] = useState<"none" | "matching" | "matched" | "done">(photoMatchedOnce ? "done" : "none"); // Profile photo, matched to the ID check
  const me = getArtist(currentArtistHandle);
  const input = useRef<HTMLInputElement>(null);

  function pick(name: string) {
    setFileName(name);
    if (!title) setTitle(name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
  }
  function onDrop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) pick(f.name);
  }
  function checkId() {
    setIdBusy(true);
    setTimeout(() => { setIdBusy(false); idCheckedOnce = true; setIdChecked(true); }, 900);
  }
  function addPhoto() {
    setPhotoState("matching");
    setTimeout(() => setPhotoState("matched"), 1100);
  }
  function register() {
    setBusy(true);
    const href = routes.receipt(sampleNewWorkId);
    setTimeout(() => (onDone ? onDone(href) : (window.location.href = href)), 900);
  }

  return (
    <Shell active="register">
      <section className={styles.section}>
        <div className={cx(styles.container, styles.stack)} style={{ gap: 28 }}>
          <div className={styles.stack} style={{ gap: 14 }}>
            <Eyebrow>{c.eyebrow}</Eyebrow>
            <h1 className={styles.h1}>{c.title}</h1>
            <p className={styles.lede}>{c.intro}</p>
          </div>

          {!idChecked && (
            <div className={styles.registerPanel}>
              <Eyebrow>{c.idEyebrow}</Eyebrow>
              <h2 className={styles.h2} style={{ margin: 0 }}>{c.idTitle}</h2>
              <p className={styles.p}>{c.idBody}</p>
              <p className={cx(styles.p, styles.small, styles.muted)}>{c.idStageName}</p>
              <div className={styles.row}>
                <button type="button" className={cx(styles.btn, styles.btnPrimary, styles.btnLg)} onClick={checkId} disabled={idBusy}>
                  {idBusy ? c.idChecking : c.idStart}
                </button>
              </div>
              <p className={cx(styles.p, styles.small, styles.muted)}>{c.idPreview}</p>
            </div>
          )}

          {idChecked && photoState !== "done" && (
            <div className={styles.registerPanel}>
              <Eyebrow>{c.photoEyebrow}</Eyebrow>
              <h2 className={styles.h2} style={{ margin: 0 }}>{c.photoTitle}</h2>
              <p className={styles.p} style={{ margin: 0 }}>{c.photoBody}</p>
              <div className={styles.photoStep}>
                {/* Viewfinder, passport proportions (7:9), with the face guide */}
                <span className={styles.viewfinder} aria-hidden="true">
                  {photoState !== "none" && me && <Avatar artist={me} className={styles.viewfinderShot} />}
                  <svg className={styles.viewfinderGuide} viewBox="0 0 70 90" preserveAspectRatio="none">
                    <ellipse cx="35" cy="38" rx="14" ry="18.5" fill="none" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2 1.6" />
                    <path d="M4 12V4h8M58 4h8v8M66 78v8h-8M12 86H4v-8" fill="none" stroke="currentColor" strokeWidth="1" />
                    <path d="M10 90c2-13 12-20 25-20s23 7 25 20" fill="none" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2 1.6" />
                  </svg>
                </span>
                <ul className={styles.photoRules}>
                  {c.photoRules.map((r) => <li key={r}>{r}</li>)}
                </ul>
              </div>
              {photoState === "matched" && <p className={styles.photoOk}>{c.photoMatched}</p>}
              <div className={styles.row}>
                {photoState === "matched" ? (
                  <>
                    <button type="button" className={cx(styles.btn, styles.btnPrimary, styles.btnLg)} onClick={() => { photoMatchedOnce = true; setPhotoState("done"); }}>
                      {c.photoContinue}
                    </button>
                    <button type="button" className={cx(styles.btn, styles.btnGhost)} onClick={() => setPhotoState("none")}>
                      {c.photoRetake}
                    </button>
                  </>
                ) : (
                  <button type="button" className={cx(styles.btn, styles.btnPrimary, styles.btnLg)} onClick={addPhoto} disabled={photoState === "matching"}>
                    {photoState === "matching" ? c.photoMatching : c.photoStart}
                  </button>
                )}
              </div>
              <p className={cx(styles.p, styles.small, styles.muted)} style={{ margin: 0 }}>{c.photoCameraOnly}</p>
              <p className={cx(styles.p, styles.small, styles.muted)}>{c.photoPreview}</p>
            </div>
          )}

          {idChecked && photoState === "done" && (<>
          <ol className={styles.steps} aria-label="Steps">
            {c.steps.map((label, i) => (
              <li key={label} className={cx(styles.step, i === step && styles.stepOn, i < step && styles.stepDone)} aria-current={i === step ? "step" : undefined}>
                <span className={styles.stepNum}>{String(i + 1).padStart(2, "0")}</span>
                {label}
              </li>
            ))}
          </ol>

          <div className={styles.registerPanel}>
            {step === 0 && (
              <>
                <div
                  className={cx(styles.drop, over && styles.dropOver)}
                  onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                  onDragLeave={() => setOver(false)}
                  onDrop={onDrop}
                >
                  <p className={styles.h3}>{c.dropTitle}</p>
                  <p className={cx(styles.p, styles.small, styles.muted)} style={{ maxWidth: 440 }}>{c.dropHint}</p>
                  <div className={styles.row} style={{ justifyContent: "center" }}>
                    <button type="button" className={cx(styles.btn, styles.btnGhost)} onClick={() => input.current?.click()}>
                      {c.chooseFile}
                    </button>
                    <button type="button" className={styles.textButton} onClick={() => pick("dana-airport-2.mp4")}>
                      {c.useSample}
                    </button>
                  </div>
                  <input ref={input} type="file" accept="video/*,image/*" hidden onChange={(e) => e.target.files?.[0] && pick(e.target.files[0].name)} />
                </div>
                {fileName && (
                  <div className={styles.fileRow}>
                    <span className={cx(styles.fileThumb, styles.stripes)} aria-hidden="true" />
                    <span className={styles.p} style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{fileName}</span>
                  </div>
                )}
                <div className={styles.row}>
                  <button type="button" className={cx(styles.btn, styles.btnPrimary, styles.btnLg)} disabled={!fileName} onClick={() => setStep(1)}>
                    {c.next}
                  </button>
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <label className={styles.field}>
                  <span className={styles.label}>{c.fieldTitle}</span>
                  <input className={styles.input} value={title} onChange={(e) => setTitle(e.target.value)} required />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>{c.fieldDescription}</span>
                  <textarea className={styles.input} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>{c.fieldRights}</span>
                  <input className={styles.input} value={rightsHolder} onChange={(e) => setRightsHolder(e.target.value)} required />
                  <span className={cx(styles.small, styles.muted)}>{c.rightsHint}</span>
                </label>
                <div className={cx(styles.card, styles.cardTint)}>
                  <label className={styles.checkboxRow}>
                    <input type="checkbox" checked={licensing} onChange={(e) => setLicensing(e.target.checked)} />
                    <span>
                      <span className={styles.label} style={{ display: "block" }}>{c.licensing}</span>
                      <span className={cx(styles.small, styles.muted)}>{c.licensingHint}</span>
                    </span>
                  </label>
                  {licensing && (
                    <RecordRows rows={licenseOptions.map((o) => [o.label, formatPrice(o.priceUsd)] as [string, string])} />
                  )}
                </div>
                <div className={cx(styles.card, styles.cardTint)}>
                  <label className={styles.checkboxRow}>
                    <input type="checkbox" checked={reshare} onChange={(e) => setReshare(e.target.checked)} />
                    <span>
                      <span className={styles.label} style={{ display: "block" }}>{c.reshare}</span>
                      <span className={cx(styles.small, styles.muted)}>{c.reshareHint}</span>
                    </span>
                  </label>
                </div>
                <div className={styles.row}>
                  <button type="button" className={cx(styles.btn, styles.btnGhost)} onClick={() => setStep(0)}>{c.back}</button>
                  <button type="button" className={cx(styles.btn, styles.btnPrimary, styles.btnLg)} disabled={!title.trim() || !rightsHolder.trim()} onClick={() => setStep(2)}>
                    {c.next}
                  </button>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <h2 className={styles.h2}>{c.reviewTitle}</h2>
                <RecordRows
                  rows={[
                    [c.fieldTitle, title],
                    [c.reviewFile, fileName ?? ""],
                    [c.reviewRights, rightsHolder],
                    [c.reviewLicensing, licensing ? c.yes : c.no],
                    [c.reviewReshare, reshare ? c.yes : c.no],
                  ]}
                />
                <p className={cx(styles.p, styles.small, styles.muted)}>{c.reviewNote}</p>
                <div className={cx(styles.card, styles.cardTint)}>
                  <label className={styles.checkboxRow}>
                    <input type="checkbox" checked={rightsStated} onChange={(e) => setRightsStated(e.target.checked)} />
                    <span>
                      <span className={styles.label} style={{ display: "block" }}>{c.rightsStatement}</span>
                      <span className={cx(styles.small, styles.muted)}>{c.rightsDraft}</span>
                    </span>
                  </label>
                </div>
                {!rightsStated && <p className={cx(styles.p, styles.small, styles.muted)}>{c.rightsStatementNeeded}</p>}
                <div className={styles.row}>
                  <button type="button" className={cx(styles.btn, styles.btnGhost)} onClick={() => setStep(1)} disabled={busy}>{c.back}</button>
                  <button type="button" className={cx(styles.btn, styles.btnPrimary, styles.btnLg)} onClick={register} disabled={busy || !rightsStated}>
                    {busy ? c.registering : c.registerButton}
                  </button>
                </div>
              </>
            )}
          </div>
          </>)}
        </div>
      </section>
    </Shell>
  );
}
