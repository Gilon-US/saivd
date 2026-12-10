"use client";

// 4. DASHBOARD: the artist's uploads, license requests and copy reports in one inbox,
// and the social accounts they post registered clips to.

import { useState } from "react";
import styles from "../pilot.module.css";
import { content, fill } from "../content";
import { routes, formatDate, formatTime, formatPrice } from "../helpers";
import { getInbox, getWork, getWorksBy, getLicenseOption, getChannels, getArtist, currentArtistHandle, type InboxItem } from "../mock-data";
import { ChannelMark } from "../PostToChannels";
import TakedownKit from "../TakedownKit";
import { Shell, Eyebrow, cx } from "../ui";

type Tab = "all" | InboxItem["kind"];

export default function DashboardScreen() {
  const c = content.dashboard;
  const items = getInbox();
  const [tab, setTab] = useState<Tab>("all");
  const [openId, setOpenId] = useState<string | null>(items.find((i) => i.status === "new")?.id ?? null);
  const [handled, setHandled] = useState<Record<string, string>>({});
  const ch = content.channels;
  const [connected, setConnected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(getChannels().map((x) => [x.id, x.connected])),
  );

  const clips = getWorksBy(currentArtistHandle).length;
  const openRequests = items.filter((i) => i.kind === "license" && i.status !== "done" && !handled[i.id]).length;
  const newReports = items.filter((i) => i.kind === "report" && i.status === "new" && !handled[i.id]).length;
  const shown = tab === "all" ? items : items.filter((i) => i.kind === tab);
  const tabs: Tab[] = ["all", "license", "report", "upload"];

  return (
    <Shell active="dashboard">
      <section className={styles.section}>
        <div className={cx(styles.container, styles.stack)} style={{ gap: 32 }}>
          <div className={styles.dashHead}>
            <div className={styles.stack} style={{ gap: 14 }}>
              <Eyebrow>{c.eyebrow}</Eyebrow>
              <h1 className={styles.h1}>{c.title}</h1>
            </div>
            <a href={routes.register} className={cx(styles.btn, styles.btnPrimary, styles.btnLg)}>{content.nav.register}</a>
          </div>

          <div className={styles.stats}>
            <div className={styles.stat}><span className={styles.statNum}>{clips}</span><span className={cx(styles.small, styles.muted)}>{c.statClips}</span></div>
            <div className={styles.stat}><span className={styles.statNum}>{openRequests}</span><span className={cx(styles.small, styles.muted)}>{c.statRequests}</span></div>
            <div className={styles.stat}><span className={styles.statNum}>{newReports}</span><span className={cx(styles.small, styles.muted)}>{c.statReports}</span></div>
          </div>

          <div>
            <div className={styles.tabs} role="tablist" aria-label="Inbox">
              {tabs.map((t) => {
                const count = t === "all" ? items.length : items.filter((i) => i.kind === t).length;
                return (
                  <button key={t} type="button" role="tab" aria-selected={tab === t} className={cx(styles.tab, tab === t && styles.tabOn)} onClick={() => setTab(t)}>
                    {c.tabs[t]}
                    <span className={styles.tabCount}>{count}</span>
                  </button>
                );
              })}
            </div>

            {shown.length === 0 ? (
              <p className={styles.p} style={{ padding: "24px 0" }}>{c.empty}</p>
            ) : (
              <ul className={styles.inbox}>
                {shown.map((item) => {
                  const work = getWork(item.workId);
                  const option = item.licenseOptionId ? getLicenseOption(item.licenseOptionId) : undefined;
                  const isOpen = openId === item.id;
                  const done = handled[item.id];
                  const isNew = item.status === "new" && !done;
                  return (
                    <li key={item.id} className={styles.item}>
                      <span className={cx(styles.itemThumb, styles.stripes)} aria-hidden="true" />
                      <div className={styles.stack} style={{ gap: 4 }}>
                        <span className={styles.kind}>
                          <span className={cx(styles.kindDot, isNew && styles.kindDotNew)} />
                          {c.kind[item.kind]}
                          {item.kind === "report" && item.copyWhere ? ` · ${item.copyWhere}` : ""}
                          {option ? ` · ${option.label} · ${formatPrice(option.priceUsd)}` : ""}
                        </span>
                        <p className={styles.itemTitle}>
                          {item.from ? `${item.from}: ` : ""}
                          {item.headline}
                        </p>
                        <p className={styles.itemMeta}>
                          {work?.title} · {formatDate(item.whenIso)}, {formatTime(item.whenIso)} {content.dates.timeZoneLabel}
                          {done ? ` · ${done}` : ""}
                        </p>
                      </div>
                      <div className={styles.itemAction}>
                        {item.kind === "upload" ? (
                          work && (
                            <div className={styles.row} style={{ gap: 8 }}>
                              <a href={routes.receipt(work.id)} className={cx(styles.btn, styles.btnGhost)}>{ch.postClip}</a>
                              <a href={routes.work(work.id)}>{c.viewWork}</a>
                            </div>
                          )
                        ) : (
                          <button type="button" className={cx(styles.btn, styles.btnGhost)} aria-expanded={isOpen} onClick={() => setOpenId(isOpen ? null : item.id)}>
                            {isOpen ? c.close : c.review}
                          </button>
                        )}
                      </div>

                      {isOpen && item.kind !== "upload" && (
                        <div className={styles.itemDetail}>
                          <p className={styles.quote}>“{item.detail}”</p>
                          <div className={styles.row}>
                            {item.kind === "license" && option && (
                              <>
                                <button type="button" className={cx(styles.btn, styles.btnPrimary)} onClick={() => { setHandled({ ...handled, [item.id]: "Accepted" }); setOpenId(null); }}>
                                  {fill(c.accept, { price: formatPrice(option.priceUsd) })}
                                </button>
                                <button type="button" className={cx(styles.btn, styles.btnGhost)} onClick={() => { setHandled({ ...handled, [item.id]: "Declined" }); setOpenId(null); }}>
                                  {c.decline}
                                </button>
                              </>
                            )}
                            {item.kind === "report" && (
                              <>
                                <button type="button" className={cx(styles.btn, styles.btnGhost)}>{c.openCopy}</button>
                                <button type="button" className={cx(styles.btn, styles.btnGhost)} onClick={() => { setHandled({ ...handled, [item.id]: "Handled" }); setOpenId(null); }}>
                                  {c.markHandled}
                                </button>
                              </>
                            )}
                          </div>
                          {item.kind === "report" && work && getArtist(work.artistHandle) && (
                            <TakedownKit work={work} artist={getArtist(work.artistHandle)!} platform={item.copyWhere ?? "the platform"} />
                          )}
                          <p className={styles.previewNote}>{c.previewOnly}</p>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className={styles.stack} style={{ gap: 16 }}>
            <Eyebrow>{ch.dashEyebrow}</Eyebrow>
            <h2 className={styles.h2}>{ch.dashTitle}</h2>
            <p className={styles.p}>{ch.dashIntro}</p>
            <div className={styles.channelGrid}>
              {getChannels().map((x) => (
                <div key={x.id} className={cx(styles.channel, !connected[x.id] && styles.channelOff)}>
                  <ChannelMark channel={x} />
                  <span style={{ minWidth: 0 }}>
                    <span className={styles.channelName}>{x.name}</span>
                    <span className={styles.channelMeta}>
                      {connected[x.id] ? fill(ch.postsCount, { count: x.postsCount }) : ch.notConnected}
                    </span>
                  </span>
                  {connected[x.id] ? (
                    <span className={styles.channelMeta} style={{ marginLeft: "auto" }}>{ch.connected}</span>
                  ) : (
                    <button type="button" className={styles.channelConnect} onClick={() => setConnected({ ...connected, [x.id]: true })}>
                      {ch.connect}
                    </button>
                  )}
                </div>
              ))}
            </div>
            <p className={styles.previewNote}>{ch.previewOnly}</p>
          </div>
        </div>
      </section>
    </Shell>
  );
}
