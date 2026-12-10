export type LibraryViewMode = "compact" | "full";

export const LIBRARY_VIEW_STORAGE_KEY = "saivd.artists.libraryView";

export function readLibraryViewMode(): LibraryViewMode {
  if (typeof window === "undefined") return "full";
  try {
    const raw = window.localStorage.getItem(LIBRARY_VIEW_STORAGE_KEY);
    if (raw === "full" || raw === "compact") return raw;
  } catch {
    /* ignore */
  }
  return "full";
}

export function writeLibraryViewMode(mode: LibraryViewMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LIBRARY_VIEW_STORAGE_KEY, mode);
  } catch {
    /* ignore */
  }
}
