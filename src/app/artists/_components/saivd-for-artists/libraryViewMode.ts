export type LibraryViewMode = "list" | "compact" | "full";

export const LIBRARY_VIEW_STORAGE_KEY = "saivd.artists.libraryView";

/** Default is Compact. Saved List / Full preferences are honored on desktop. */
export function readLibraryViewMode(): LibraryViewMode {
  if (typeof window === "undefined") return "compact";
  try {
    const raw = window.localStorage.getItem(LIBRARY_VIEW_STORAGE_KEY);
    if (raw === "list" || raw === "full" || raw === "compact") return raw;
  } catch {
    /* ignore */
  }
  return "compact";
}

export function writeLibraryViewMode(mode: LibraryViewMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LIBRARY_VIEW_STORAGE_KEY, mode);
  } catch {
    /* ignore */
  }
}

/** Phones: always Compact regardless of saved preference (matches viewer Library). */
export function isLibraryNarrowViewport(
  width = typeof window !== "undefined" ? window.innerWidth : 1440,
): boolean {
  return width <= 767;
}

export const LIBRARY_VIEW_OPTIONS: ReadonlyArray<{
  mode: LibraryViewMode;
  label: "List" | "Compact" | "Full";
}> = [
  { mode: "list", label: "List" },
  { mode: "compact", label: "Compact" },
  { mode: "full", label: "Full" },
];
