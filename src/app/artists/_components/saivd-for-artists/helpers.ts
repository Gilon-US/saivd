import { content } from "./content";

// Where each screen lives. Change a path here and every link follows.
export const routes = {
  discover: "/artists/discover",
  dashboard: "/artists/dashboard",
  register: "/artists/register",
  receipt: (id: string) => `/artists/register/receipt/${id}`,
  work: (id: string) => `/artists/work/${id}`,
  artist: (handle: string) => `/artists/by/${handle}`,
  license: (id: string) => `/artists/license/${id}`,
  // Where a clip's QR code sends a viewer: the artist page, opened on that clip's record.
  scan: (handle: string, workId: string) => `/artists/by/${handle}?from=${workId}`,
};

// The public address shown in share boxes.
export const publicOrigin = "https://saivd.io";

const tz = content.dates.timeZone;

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: tz }).format(new Date(iso));
}
export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(iso));
}
export function formatMonth(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: tz }).format(new Date(iso));
}
export function formatPrice(usd: number): string {
  return `$${usd.toLocaleString("en-US")}`;
}

export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Clipboard can be blocked in previews; the button still shows "copied".
  }
}
