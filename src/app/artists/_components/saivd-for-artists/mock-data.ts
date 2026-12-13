// ─────────────────────────────────────────────────────────────────────────────
// SAMPLE DATA ONLY. Every artist, clip, price and request below is made up.
//
// When these pages go live, the core team swaps the functions at the bottom
// (getArtist, getWork, ...) for calls to the real Saivd backend. The pages only
// use those functions, so nothing else has to change.
//
// Prices are placeholders: pilot pricing hasn't been decided.
// ─────────────────────────────────────────────────────────────────────────────

import { samplePhotos } from "./sample-photos";
import type { ContentCategorySlug } from "./contentCategories";

export type Artist = {
  handle: string;
  name: string;
  initials: string; // Kept for alt text and search only; the profile always shows a photo
  // The artist's photo, taken at sign-up and matched to their ID check. Required for real accounts.
  photo?: string;
  discipline: string;
  city: string;
  bio: string; // The one-line bio under their name
  joinedIso: string;
  // The full bio, in the artist's own words. They pick their own headings (experience, process, training...).
  about?: { story: string; sections: { title: string; items: string[] }[] };
};

export type LicenseOption = {
  id: string;
  label: string;
  detail: string;
  priceUsd: number;
};

export type Work = {
  id: string;
  artistHandle: string;
  title: string;
  description: string;
  kind: "video" | "image";
  shape: "vertical" | "wide";
  duration: string; // "0:58"
  fileName: string;
  registeredIso: string;
  /** Pilot: when the mock work was watermarked; used for Discover sort. */
  watermarkedIso: string;
  /** Pilot content category (matches CONTENT_CATEGORIES). */
  category: ContentCategorySlug;
  recordId: string;
  licensing: boolean;
  reshare: boolean; // The artist lets ID-checked members reshare this clip to their page
  rightsHolder?: string; // Who the artist said holds the rights when registering. Defaults to the artist's name.
};

export type InboxItem = {
  id: string;
  kind: "upload" | "license" | "report";
  workId: string;
  whenIso: string;
  from?: string;
  headline: string;
  detail: string;
  status: "new" | "open" | "done";
  licenseOptionId?: string;
  copyWhere?: string;
};

export const licenseOptions: LicenseOption[] = [
  { id: "social", label: "Social repost", detail: "One post on one account, credited to the artist", priceUsd: 75 },
  { id: "show", label: "Podcast or web show", detail: "One episode, online only", priceUsd: 250 },
  { id: "commercial", label: "Ad or broadcast", detail: "One campaign or air date, up to 90 days", priceUsd: 600 },
];

export const artists: Artist[] = [
  { handle: "dana-ruiz", name: "Dana Ruiz", initials: "DR", discipline: "Stand-up", city: "Los Angeles", bio: "Stand-up about airports, landlords and my family's group chat. New clips most Thursdays.", joinedIso: "2026-11-18T17:00:00Z",
    about: {
      story: "I started doing stand-up after ten years of telling the same airport stories at parties and realizing people kept asking for them. Most of my act comes from my family: my mom, my landlord, and a group chat with forty-one people in it. I film my sets because a lot of people who'd like the jokes will never be in the room.",
      sections: [
        { title: "Experience", items: ["Weekly spot at a Silver Lake open mic since 2022", "Opened for touring headliners on the West Coast, 2024 to 2025", "Finalist, regional new comics showcase, 2025"] },
        { title: "How I work", items: ["I write on planes and test new bits at open mics for a few weeks before I film them.", "Every clip is one take from a live set. I don't splice in other audiences."] },
        { title: "Training", items: ["Improv and sketch writing classes, 2019 to 2021", "BA in communications"] },
      ],
    },
  },
  { handle: "theo-park", name: "Theo Park", initials: "TP", discipline: "Sketch", city: "New York", bio: "Two-minute sketches shot on a phone in my kitchen.", joinedIso: "2026-11-20T17:00:00Z" },
  { handle: "priya-nair", name: "Priya Nair", initials: "PN", discipline: "Stand-up", city: "Chicago", bio: "Crowd work and long bits about being the eldest daughter.", joinedIso: "2026-11-22T17:00:00Z" },
  { handle: "marcus-bell", name: "Marcus Bell", initials: "MB", discipline: "Improv", city: "Austin", bio: "Improv scenes from Tuesday night shows, cut down to the best minute.", joinedIso: "2026-11-25T17:00:00Z" },
  { handle: "lena-okafor", name: "Lena Okafor", initials: "LO", discipline: "Character", city: "Atlanta", bio: "Characters you've definitely met at a wedding.", joinedIso: "2026-11-27T17:00:00Z" },
  { handle: "sam-whitfield", name: "Sam Whitfield", initials: "SW", discipline: "Musical", city: "Portland", bio: "Songs about small problems, played on a very cheap keyboard.", joinedIso: "2026-12-01T17:00:00Z" },
];

// Preview only: give each sample artist an AI-generated sample selfie.
for (const a of artists) a.photo ??= samplePhotos[a.handle];

export const works: Work[] = [
  { id: "airport-security-2", artistHandle: "dana-ruiz", title: "Airport security, part 2", description: "The TSA agent who wanted to talk about my snacks.", kind: "video", shape: "vertical", duration: "0:58", fileName: "dana-airport-2.mp4", registeredIso: "2026-12-08T05:41:00Z", watermarkedIso: "2026-12-08T06:05:00Z", category: "comedy", recordId: "SVD-7Q4K-2M9X", licensing: true, reshare: true },
  { id: "landlord-group-chat", artistHandle: "dana-ruiz", title: "My landlord's group chat", description: "He added the whole building. Then he added his mom.", kind: "video", shape: "vertical", duration: "1:12", fileName: "dana-landlord.mp4", registeredIso: "2026-12-03T04:10:00Z", watermarkedIso: "2026-12-03T04:40:00Z", category: "comedy", recordId: "SVD-3H8D-5T2A", licensing: true, reshare: true },
  { id: "crowd-work-dentist", artistHandle: "dana-ruiz", title: "Crowd work: the dentist", description: "Front row, very calm, very much a dentist.", kind: "video", shape: "wide", duration: "0:41", fileName: "dana-dentist.mov", registeredIso: "2026-11-26T03:22:00Z", watermarkedIso: "2026-11-26T03:55:00Z", category: "comedy", recordId: "SVD-9B1F-6R7C", licensing: true, reshare: true },
  { id: "thanksgiving-aunt", artistHandle: "dana-ruiz", title: "Thanksgiving at my aunt's", description: "Seating chart politics.", kind: "video", shape: "vertical", duration: "1:30", fileName: "dana-thanksgiving.mp4", registeredIso: "2026-11-20T02:05:00Z", watermarkedIso: "2026-11-20T02:30:00Z", category: "celebrity-and-entertainment", recordId: "SVD-1N6V-8K3P", licensing: false, reshare: false },
  { id: "kitchen-heist", artistHandle: "theo-park", title: "Kitchen heist", description: "Ocean's Eleven, but it's the last yogurt.", kind: "video", shape: "vertical", duration: "1:45", fileName: "theo-heist.mp4", registeredIso: "2026-12-06T22:00:00Z", watermarkedIso: "2026-12-07T09:15:00Z", category: "film", recordId: "SVD-4C2W-7J5E", licensing: true, reshare: true },
  { id: "eldest-daughter", artistHandle: "priya-nair", title: "Eldest daughter, chapter 4", description: "The family printer is my responsibility now.", kind: "video", shape: "vertical", duration: "1:05", fileName: "priya-eldest-4.mp4", registeredIso: "2026-12-05T03:30:00Z", watermarkedIso: "2026-12-05T04:10:00Z", category: "comedy", recordId: "SVD-8F5L-2D9Q", licensing: true, reshare: true },
  { id: "tuesday-scene", artistHandle: "marcus-bell", title: "The world's slowest bank robbery", description: "Suggestion from the audience: 'bank, but polite'.", kind: "video", shape: "wide", duration: "0:59", fileName: "marcus-bank.mov", registeredIso: "2026-12-04T05:00:00Z", watermarkedIso: "2026-12-04T05:25:00Z", category: "film", recordId: "SVD-6P3T-1G8H", licensing: true, reshare: true },
  { id: "wedding-dj", artistHandle: "lena-okafor", title: "The wedding DJ who has notes", description: "He's been doing this 30 years. He has notes.", kind: "video", shape: "vertical", duration: "0:52", fileName: "lena-dj.mp4", registeredIso: "2026-12-02T20:15:00Z", watermarkedIso: "2026-12-02T21:00:00Z", category: "music", recordId: "SVD-2R7N-4X6B", licensing: true, reshare: true },
  { id: "parking-ticket-song", artistHandle: "sam-whitfield", title: "Parking ticket ballad", description: "A love song to the meter on Alder Street.", kind: "video", shape: "wide", duration: "2:10", fileName: "sam-ballad.mp4", registeredIso: "2026-12-07T01:40:00Z", watermarkedIso: "2026-12-08T18:20:00Z", category: "music", recordId: "SVD-5M9J-3W1Z", licensing: true, reshare: true },
];

// The person signed in on the dashboard and upload pages (sample).
export const currentArtistHandle = "dana-ruiz";

// What a new registration returns in the mockup.
export const sampleNewWorkId = "airport-security-2";

// The signed-in artist's social accounts (sample). Posting isn't connected yet:
// each platform needs its own API approval before Saivd can post for an artist.
export type Channel = {
  id: string;
  name: string;
  handle?: string;
  connected: boolean;
  postsCount: number;
};

export const channels: Channel[] = [
  { id: "tiktok", name: "TikTok", handle: "@danaruiz", connected: true, postsCount: 3 },
  { id: "instagram", name: "Instagram", handle: "@danaruizcomedy", connected: true, postsCount: 3 },
  { id: "youtube", name: "YouTube", handle: "Dana Ruiz Comedy", connected: true, postsCount: 2 },
  { id: "x", name: "X", connected: false, postsCount: 0 },
  { id: "facebook", name: "Facebook", connected: false, postsCount: 0 },
  { id: "threads", name: "Threads", connected: false, postsCount: 0 },
];

export const inbox: InboxItem[] = [
  { id: "i1", kind: "license", workId: "airport-security-2", whenIso: "2026-12-08T16:20:00Z", from: "Morning Commute Podcast", headline: "Wants to play it on one episode", detail: "We'd run it at the top of Friday's episode with a credit and a link to your page.", status: "new", licenseOptionId: "show" },
  { id: "i2", kind: "report", workId: "landlord-group-chat", whenIso: "2026-12-08T14:05:00Z", from: "A visitor", headline: "Posted on another account", detail: "Same clip on an account that doesn't credit you. Posted yesterday.", status: "new", copyWhere: "TikTok" },
  { id: "i3", kind: "upload", workId: "airport-security-2", whenIso: "2026-12-08T05:41:00Z", headline: "Registered", detail: "Your receipt and share link are ready.", status: "done" },
  { id: "i4", kind: "license", workId: "crowd-work-dentist", whenIso: "2026-12-06T19:45:00Z", from: "Jordan Lee", headline: "Wants to repost it once", detail: "Would love to share this on my page, tagged to you.", status: "open", licenseOptionId: "social" },
  { id: "i5", kind: "upload", workId: "landlord-group-chat", whenIso: "2026-12-03T04:10:00Z", headline: "Registered", detail: "Your receipt and share link are ready.", status: "done" },
];

// ── Data access. Swap these for the real backend later. ─────────────────────
// Reshares: a member's page links to another artist's registered clip. Nothing is copied,
// so the record, the stamp, the credit and licensing stay with the artist who registered it.
const reshares: Record<string, string[]> = {
  "dana-ruiz": ["kitchen-heist", "wedding-dj"],
};
export function getResharesBy(handle: string): Work[] {
  return (reshares[handle] ?? []).map((id) => works.find((w) => w.id === id)).filter((w): w is Work => !!w);
}
export function hasReshared(handle: string, workId: string): boolean {
  return (reshares[handle] ?? []).includes(workId);
}
export function addReshare(handle: string, workId: string) {
  const list = (reshares[handle] ??= []);
  if (!list.includes(workId)) list.unshift(workId);
}

// Subscriptions (sample, session only). Watching needs no account; subscribing needs a free one.
let memberSignedIn = false;
const subscriptions: string[] = [];
export function isMember(): boolean {
  return memberSignedIn;
}
export function becomeMember() {
  memberSignedIn = true;
}
export function isSubscribed(handle: string): boolean {
  return subscriptions.includes(handle);
}
export function setSubscribed(handle: string, on: boolean) {
  const i = subscriptions.indexOf(handle);
  if (on && i < 0) subscriptions.unshift(handle);
  if (!on && i >= 0) subscriptions.splice(i, 1);
}
export function getSubscriptions(): string[] {
  return [...subscriptions];
}

export function getArtist(handle: string): Artist | undefined {
  return artists.find((a) => a.handle === handle);
}
export function getWork(id: string): Work | undefined {
  return works.find((w) => w.id === id);
}
export function getWorksBy(handle: string): Work[] {
  return works.filter((w) => w.artistHandle === handle).sort((a, b) => b.registeredIso.localeCompare(a.registeredIso));
}
export function getLicenseOption(id: string): LicenseOption | undefined {
  return licenseOptions.find((o) => o.id === id);
}
export function getInbox(): InboxItem[] {
  return inbox;
}
export function getChannels(): Channel[] {
  return channels;
}
// The accounts an artist shows publicly (sample: only the signed-in artist has any).
export function getPublicChannels(handle: string): Channel[] {
  return handle === currentArtistHandle ? channels.filter((c) => c.connected) : [];
}
