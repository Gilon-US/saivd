"use client";

// 3b. RECEIPT: what the artist gets after registering. The dated record and the link to share.

import styles from "../pilot.module.css";
import { content, fill } from "../content";
import { routes, formatDate, formatTime } from "../helpers";
import { getArtist, getWork } from "../mock-data";
import { Shell, Eyebrow, BadgeDisc, RegistrationCertificate, QrCode, NotFound, cx } from "../ui";
import PostToChannels from "../PostToChannels";

export default function ReceiptScreen({ id }: { id: string }) {
  const work = getWork(id);
  const artist = work ? getArtist(work.artistHandle) : undefined;
  const c = content.receipt;

  if (!work || !artist) return <NotFound what="Receipt" />;
  const tz = content.dates.timeZoneLabel;

  return (
    <Shell active="register">
      <section className={styles.dark}>
        <div className={styles.container}>
          <div className={styles.receiptHero}>
            <BadgeDisc size={64} />
            <Eyebrow>{c.eyebrow}</Eyebrow>
            <h1 className={styles.h1}>{c.title}</h1>
            <p className={styles.lede}>
              {fill(c.line, { date: formatDate(work.registeredIso), time: formatTime(work.registeredIso), tz })}
            </p>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={cx(styles.container, styles.stack)} style={{ gap: 32 }}>
          <div className={styles.twoCol}>
            <div className={styles.stack} style={{ gap: 14 }}>
              <h2 className={styles.h3}>{work.title}</h2>
              <RegistrationCertificate work={work} artist={artist}>
                <p className={styles.certNote}>{c.keepFile}</p>
              </RegistrationCertificate>
            </div>

            <div className={styles.stack} style={{ gap: 20 }}>
              <PostToChannels work={work} primary />
            <div className={cx(styles.card, styles.cardTint)}>
              <Eyebrow>{c.shareEyebrow}</Eyebrow>
              <p className={cx(styles.p, styles.small)}>{c.shareIntro}</p>
              <button type="button" className={cx(styles.btn, styles.btnGhost)} disabled>
                Public link coming soon
              </button>
              <div className={styles.qrRow}>
                <span className={styles.qr} aria-hidden="true">
                  <QrCode size={96} label={c.qrLabel} />
                </span>
                <span className={styles.previewNote}>Public link coming soon</span>
              </div>
            </div>
            </div>
          </div>

          <div className={styles.row}>
            <a href={routes.work(work.id)} className={cx(styles.btn, styles.btnGhost, styles.btnLg)}>{c.viewWork}</a>
            <button type="button" className={cx(styles.btn, styles.btnGhost, styles.btnLg)}>{c.download}</button>
            <a href={routes.register} className={cx(styles.btn, styles.btnGhost, styles.btnLg)}>{c.another}</a>
            <a href={routes.dashboard}>{c.dashboard} →</a>
          </div>
        </div>
      </section>
    </Shell>
  );
}
