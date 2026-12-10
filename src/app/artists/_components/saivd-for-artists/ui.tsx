"use client";

// Shared pieces for the artist pages: the page frame (nav + footer) and small
// building blocks. Once the main repo is visible, swap these for the shared
// components where they exist (see README).

import type { ReactNode } from "react";
import styles from "./pilot.module.css";
import { content, fill } from "./content";
import { Lockup, Mark, Stamp } from "./Logo";
import { routes, formatDate, formatTime } from "./helpers";
import { getArtist, type Artist, type Work } from "./mock-data";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Archivo:wght@700;800&family=IBM+Plex+Mono:wght@500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap";

export function cx(...names: (string | false | undefined | null)[]): string {
  return names.filter(Boolean).join(" ");
}

type NavKey = "discover" | "dashboard" | "register" | undefined;

export function Shell({ active, children }: { active?: NavKey; children: ReactNode }) {
  const c = content.nav;
  return (
    <div className={styles.root}>
      <link rel="stylesheet" href={FONTS} />
      {content.showMockBanner && <div className={styles.mockBanner}>{content.mockBanner}</div>}
      <header className={styles.nav}>
        <nav className={styles.navInner} aria-label="Artists">
          <a href={routes.discover} className={styles.navHome} aria-label={c.homeLabel}>
            <Lockup height={28} label="Saivd" />
            <span className={styles.navTag}>Artists</span>
          </a>
          <div className={styles.navLinks}>
            <a href={routes.discover} className={cx(styles.navLink, active === "discover" && styles.navLinkOn)} aria-current={active === "discover" ? "page" : undefined}>
              {c.discover}
            </a>
            <a href={routes.dashboard} className={cx(styles.navLink, active === "dashboard" && styles.navLinkOn)} aria-current={active === "dashboard" ? "page" : undefined}>
              {c.dashboard}
            </a>
            <a href={routes.register} className={cx(styles.btn, styles.btnGhost)} aria-current={active === "register" ? "page" : undefined}>
              {c.register}
            </a>
          </div>
        </nav>
      </header>
      <main className={styles.main}>{children}</main>
      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerMark}>
            <Mark height={28} />
            <span className={styles.mono}>{content.footer.tagline}</span>
          </div>
          <p className={styles.footerSmall}>
            {content.footer.scope} {content.footer.legal}
          </p>
        </div>
      </footer>
    </div>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className={styles.eyebrow}>{children}</p>;
}

export function CheckIcon({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
      <path d="M3.5 8.5l3 3 6-6.5" fill="none" stroke="#0F2E3F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CheckDisc({ large }: { large?: boolean }) {
  return (
    <span className={cx(styles.checkDisc, large && styles.checkDiscLg)}>
      <CheckIcon size={large ? 30 : 14} />
    </span>
  );
}

export function PlayIcon({ size = 16, color = "#FFFFFF" }: { size?: number; color?: string }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
      <path d="M5 3v10l8.5-5z" fill={color} />
    </svg>
  );
}

// The artist's photo. It has to be the artist: a photo taken at sign-up and
// matched to their ID check (see the register screen). No initials, logos or art.
// In this preview the sample artists use AI-generated sample selfies (sample-photos.ts).
export function Avatar({ artist, large, className }: { artist: Artist; large?: boolean; className?: string }) {
  return (
    <span className={cx(styles.avatar, styles.avatarPhoto, large && styles.avatarLg, className)} aria-hidden="true">
      {artist.photo ? <img src={artist.photo} alt="" className={styles.avatarImg} /> : <PortraitStandIn seed={artist.handle} />}
    </span>
  );
}

// A head-and-shoulders stand-in where a sample photo would go. Never shipped: real
// accounts always have a photo, because one is required at sign-up.
const PORTRAIT_TONES: [string, string, string][] = [
  ["#3E5C6E", "#C9A58A", "#1D2F3A"],
  ["#5B4A63", "#8D6A55", "#2A2230"],
  ["#4F6150", "#E0BFA2", "#26302A"],
  ["#6A5540", "#6B4A3A", "#2E241C"],
  ["#40546B", "#B98B6E", "#1E2836"],
  ["#5E4F44", "#D7B59A", "#2B231E"],
];
function PortraitStandIn({ seed }: { seed: string }) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [bg, skin, shirt] = PORTRAIT_TONES[h % PORTRAIT_TONES.length];
  const id = `p-${seed}`;
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" style={{ display: "block" }}>
      <defs>
        <radialGradient id={id} cx="35%" cy="30%" r="85%">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.25" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill={bg} />
      <path d="M14 104c2-22 17-33 36-33s34 11 36 33z" fill={shirt} />
      <rect x="42" y="56" width="16" height="18" rx="6" fill={skin} />
      <ellipse cx="50" cy="42" rx="17" ry="20" fill={skin} />
      <path d="M32 40c0-14 8-22 18-22s19 7 18 22c-3-7-9-11-18-11s-15 4-18 11z" fill={shirt} opacity="0.85" />
      <rect width="100" height="100" fill={`url(#${id})`} />
    </svg>
  );
}

// Placeholder QR drawn as crisp modules (the brand's QR style). The real one comes from the backend.
export function QrCode({ size = 96, label }: { size?: number; label: string }) {
  return (
    <svg viewBox="0 0 21 21" width={size} height={size} role="img" aria-label={label} shapeRendering="crispEdges" style={{ display: "block" }}>
      <path
        d="M0 0h7v1h-7zM0 6h7v1h-7zM0 0h1v7h-1zM6 0h1v7h-1zM2 2h3v3h-3zM14 0h7v1h-7zM14 6h7v1h-7zM14 0h1v7h-1zM20 0h1v7h-1zM16 2h3v3h-3zM0 14h7v1h-7zM0 20h7v1h-7zM0 14h1v7h-1zM6 14h1v7h-1zM2 16h3v3h-3zM8 1h1v1h-1zM9 3h2v1h-2zM8 5h1v2h-1zM10 6h2v1h-2zM8 8h3v1h-3zM12 8h1v2h-1zM0 9h2v1h-2zM3 8h1v3h-1zM5 10h2v1h-2zM9 10h1v2h-1zM11 11h3v1h-3zM15 8h1v1h-1zM17 9h2v1h-2zM14 10h1v2h-1zM16 11h1v2h-1zM19 12h2v1h-2zM8 13h2v1h-2zM11 14h1v2h-1zM13 13h1v1h-1zM8 16h2v1h-2zM12 17h2v1h-2zM9 19h3v1h-3zM14 15h2v1h-2zM17 14h1v2h-1zM19 15h2v1h-2zM15 17h1v3h-1zM17 18h2v1h-2zM18 20h3v1h-3z"
        fill="#0F2E3F"
      />
    </svg>
  );
}

// "Registered by Dana Ruiz · Dec 7, 2026 · 9:41 PM PT" bar under the player.
// The artist's signature under the player: who registered the clip, and the badge.
export function RegisteredBar({ work, artist }: { work: Work; artist: Artist }) {
  return (
    <div className={styles.regBar}>
      <a href={routes.artist(artist.handle)} className={styles.regArtist}>
        <Avatar artist={artist} />
        <span style={{ minWidth: 0 }}>
          <span className={styles.regWho}>{artist.name}</span>
          <span className={styles.regWhen}>{artist.discipline} · {formatDate(work.registeredIso)}</span>
        </span>
      </a>
      <RegisteredPill label={content.certificate.verifiedBadge} />
    </div>
  );
}

// The "Registered" badge, in the style of the explainer video: a Steel Blue disc with a
// white check, ringed in white. Says "Registered", never "Verified": Saivd records who
// registered a file and when, not who made it.
// The verification stamp (see Stamp in Logo.tsx). Kept under this name so every screen
// that showed the old check disc now shows the stamp.
export function BadgeDisc({ size = 28, label }: { size?: number; label?: string }) {
  return <Stamp size={size} label={label} />;
}
export function RegisteredPill({ small, label }: { small?: boolean; label?: string }) {
  return (
    <span className={cx(styles.regPill, small && styles.regPillSm)}>
      <BadgeDisc size={small ? 16 : 22} />
      {label ?? content.certificate.badge}
    </span>
  );
}

// The registration certificate. One component for the work page, the artist page opened
// from a QR scan, and the receipt, so the record always looks the same.
// It leads with the artist. The technical record (ID, file, exact time, check) sits in a
// "Record details" drawer for licensors, press and disputes.
export function RegistrationCertificate({
  work,
  artist,
  showClip,
  verified,
  nameAs,
  children,
}: {
  work: Work;
  artist: Artist;
  showClip?: boolean;
  // True where the page shows the clip Saivd serves and has checked it against the
  // registered file (work page, QR scan). In the live app this comes from that check.
  verified?: boolean;
  // "h1" where the card is the first thing on the page (QR scan).
  nameAs?: "h1";
  children?: ReactNode;
}) {
  const c = content.certificate;
  const Name = nameAs ?? "span";
  const tz = content.dates.timeZoneLabel;
  return (
    <div className={cx(styles.dark, styles.cert)}>
      <div className={styles.certTop}>
        <Eyebrow>{verified ? c.verifiedEyebrow : c.eyebrow}</Eyebrow>
        <span className={styles.certSeal}>
          <Stamp size={84} label={verified ? c.verifiedBadge : c.badge} />
          <span className={styles.certSealLabel}>{verified ? c.verifiedBadge : c.badge}</span>
        </span>
      </div>

      <a href={routes.artist(artist.handle)} className={styles.certArtist}>
        <Avatar artist={artist} className={styles.certAvatar} />
        <span style={{ minWidth: 0 }}>
          <Name className={styles.certName} style={{ margin: 0 }}>{artist.name}</Name>
          <span className={styles.certMeta}>{artist.discipline} · {artist.city}</span>
        </span>
      </a>

      {showClip && <p className={styles.certClip}>{work.title}</p>}

      <p className={styles.certStatement}>
        {fill(verified ? c.verifiedStatement : c.registeredStatement, { artist: artist.name, date: formatDate(work.registeredIso) })}
      </p>

      {children}

      <details className={styles.certDetails}>
        <summary>{c.details}</summary>
        <dl className={styles.certGrid}>
          <div>
            <dt className={styles.certLabel}>{c.registeredAt}</dt>
            <dd className={styles.certValue}>{formatDate(work.registeredIso)} · {formatTime(work.registeredIso)} {tz}</dd>
          </div>
          <div>
            <dt className={styles.certLabel}>{c.file}</dt>
            <dd className={styles.certValue}>{work.fileName}</dd>
          </div>
          {verified && (
            <div>
              <dt className={styles.certLabel}>{c.check}</dt>
              <dd className={styles.certValue}>{c.checkValue}</dd>
            </div>
          )}
          <div>
            <dt className={styles.certLabel}>{c.recordId}</dt>
            <dd className={styles.certValue}>{work.recordId}</dd>
          </div>
        </dl>
      </details>
    </div>
  );
}

export function RecordRows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className={styles.record}>
      {rows.map(([k, v]) => (
        <div className={styles.recRow} key={k}>
          <dt className={styles.recK}>{k}</dt>
          <dd className={styles.recV}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function WorkThumb({ work, className }: { work: Work; className?: string }) {
  return (
    <div className={cx(styles.thumb, styles.stripes, className)}>
      <span className={styles.thumbTag}>
        <BadgeDisc size={16} />
        {content.certificate.badge}
      </span>
      <span className={styles.thumbPlay} aria-hidden="true">
        <PlayIcon size={14} />
      </span>
      <span className={styles.thumbDur}>{work.duration}</span>
    </div>
  );
}

export function WorkCard({ work, showArtist }: { work: Work; showArtist?: boolean }) {
  const artist = getArtist(work.artistHandle);
  return (
    <a href={routes.work(work.id)} className={styles.workCard}>
      <WorkThumb work={work} />
      <h3 className={styles.workCardTitle}>{work.title}</h3>
      <p className={styles.workCardMeta}>
        {showArtist && artist ? `${artist.name} · ` : ""}
        {fill(content.artist.workCardDate, { date: formatDate(work.registeredIso) })}
      </p>
    </a>
  );
}

export function NotFound({ what }: { what: string }) {
  return (
    <Shell>
      <section className={styles.section}>
        <div className={cx(styles.container, styles.stack)}>
          <h1 className={styles.h2}>{what} not found.</h1>
          <a href={routes.discover}>{content.nav.discover} →</a>
        </div>
      </section>
    </Shell>
  );
}
