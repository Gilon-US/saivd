import { content } from "./content";

// Where each screen lives. Change a path here and every link follows.
// Paths stay under /artists/* (studio only). No absolute public origin.
export const routes = {
  discover: "/artists/discover",
  dashboard: "/artists/dashboard",
  register: "/artists/register",
  receipt: (id: string) => `/artists/register/receipt/${id}`,
  work: (id: string) => `/artists/work/${id}`,
  artist: (handle: string) => `/artists/by/${handle}`,
  license: (id: string) => `/artists/license/${id}`,
  // Sample QR destination inside the artists app (not a creator public watch URL).
  scan: (handle: string, workId: string) => `/artists/by/${handle}?from=${workId}`,
};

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
