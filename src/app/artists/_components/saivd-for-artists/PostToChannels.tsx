"use client";

// Post a registered clip to the artist's own social accounts, with the clip's Saivd link
// in the caption. Used on the receipt; the dashboard lists the connected accounts.
//
// Mockup only: nothing is posted. Going live needs each platform's API approval
// (TikTok, Meta for Instagram, Facebook and Threads, YouTube, X). See README.

import { useState } from "react";
import styles from "./pilot.module.css";
import { content, fill } from "./content";
import { routes, publicOrigin } from "./helpers";
import { getChannels, type Channel, type Work } from "./mock-data";
import { Eyebrow, CheckDisc, cx } from "./ui";

const SHORT: Record<string, string> = { tiktok: "TT", instagram: "IG", youtube: "YT", x: "X", facebook: "FB", threads: "TH" };

export function ChannelMark({ channel }: { channel: Channel }) {
  return (
    <span className={styles.channelMark} aria-hidden="true">
      {SHORT[channel.id] ?? channel.name.slice(0, 2).toUpperCase()}
    </span>
  );
}

export default function PostToChannels({ work, primary }: { work: Work; primary?: boolean }) {
  const c = content.channels;
  const [connected, setConnected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(getChannels().map((ch) => [ch.id, ch.connected])),
  );
  const [selected, setSelected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(getChannels().map((ch) => [ch.id, ch.connected])),
  );
  const link = publicOrigin + routes.work(work.id);
  const [caption, setCaption] = useState(fill(c.captionDefault, { title: work.title, link }));
  const [posted, setPosted] = useState<string[] | null>(null);

  const channels = getChannels();
  const picked = channels.filter((ch) => connected[ch.id] && selected[ch.id]);

  function onConnect(id: string) {
    setConnected((m) => ({ ...m, [id]: true }));
    setSelected((m) => ({ ...m, [id]: true }));
  }

  if (posted) {
    return (
      <div className={cx(styles.card, styles.cardTint)}>
        <Eyebrow>{c.eyebrow}</Eyebrow>
        <div className={styles.success} role="status">
          <CheckDisc />
          <span>{fill(c.posted, { list: posted.join(", ") })}</span>
        </div>
        <p className={cx(styles.p, styles.small, styles.muted)}>{c.reencode}</p>
        <p className={styles.previewNote}>{c.previewOnly}</p>
      </div>
    );
  }

  return (
    <div className={cx(styles.card, styles.cardTint)}>
      <Eyebrow>{c.eyebrow}</Eyebrow>
      <p className={cx(styles.p, styles.small)}>{c.intro}</p>

      <div className={styles.channelGrid} role="group" aria-label={c.eyebrow}>
        {channels.map((ch) =>
          connected[ch.id] ? (
            <button
              key={ch.id}
              type="button"
              className={cx(styles.channel, selected[ch.id] && styles.channelOn)}
              aria-pressed={Boolean(selected[ch.id])}
              onClick={() => setSelected((m) => ({ ...m, [ch.id]: !m[ch.id] }))}
            >
              <ChannelMark channel={ch} />
              <span style={{ minWidth: 0 }}>
                <span className={styles.channelName}>{ch.name}</span>
                <span className={styles.channelMeta}>{ch.handle ?? c.connected}</span>
              </span>
              <span className={styles.channelBox} aria-hidden="true">
                {selected[ch.id] && (
                  <svg viewBox="0 0 16 16" width={11} height={11}>
                    <path d="M3.5 8.5l3 3 6-6.5" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
            </button>
          ) : (
            <div key={ch.id} className={cx(styles.channel, styles.channelOff)}>
              <ChannelMark channel={ch} />
              <span style={{ minWidth: 0 }}>
                <span className={styles.channelName}>{ch.name}</span>
                <span className={styles.channelMeta}>{c.notConnected}</span>
              </span>
              <button type="button" className={styles.channelConnect} onClick={() => onConnect(ch.id)}>
                {c.connect}
              </button>
            </div>
          ),
        )}
      </div>

      <label className={styles.field}>
        <span className={styles.label}>{c.caption}</span>
        <textarea className={cx(styles.input, styles.captionBox)} rows={3} value={caption} onChange={(e) => setCaption(e.target.value)} />
      </label>

      <button
        type="button"
        className={cx(styles.btn, primary ? styles.btnPrimary : styles.btnGhost, styles.btnLg, styles.btnBlock)}
        disabled={picked.length === 0}
        onClick={() => setPosted(picked.map((ch) => ch.name))}
      >
        {picked.length === 0 ? c.pickOne : picked.length === 1 ? c.postOne : fill(c.post, { count: picked.length })}
      </button>
      <p className={cx(styles.p, styles.small, styles.muted)}>{c.reencode}</p>
      <p className={styles.previewNote}>{c.previewOnly}</p>
    </div>
  );
}
