/**
 * Client-side library filter/sort helpers for the artists dashboard.
 * Watermarked = same record check that gates Copy link (status + processed_url).
 */

export type DateFilter = "all" | "7d" | "30d" | "year";
export type SizeBucket = "under10" | "10to100" | "100to1g" | "over1g";
export type LengthBucket = "under1" | "1to5" | "5to20" | "over20";
export type SortOption =
  | "newest"
  | "oldest"
  | "name_asc"
  | "name_desc"
  | "featured";

export type PanelFilters = {
  fileTypes: string[];
  sizeBuckets: SizeBucket[];
  dateFilters: DateFilter[];
  lengthBuckets: LengthBucket[];
};

export const EMPTY_PANEL_FILTERS: PanelFilters = {
  fileTypes: [],
  sizeBuckets: [],
  dateFilters: [],
  lengthBuckets: [],
};

export const SIZE_BUCKET_OPTIONS: { value: SizeBucket; label: string }[] = [
  { value: "under10", label: "Under 10 MB" },
  { value: "10to100", label: "10 to 100 MB" },
  { value: "100to1g", label: "100 MB to 1 GB" },
  { value: "over1g", label: "Over 1 GB" },
];

export const DATE_FILTER_OPTIONS: { value: DateFilter; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "year", label: "This year" },
];

export const LENGTH_BUCKET_OPTIONS: { value: LengthBucket; label: string }[] = [
  { value: "under1", label: "Under 1 min" },
  { value: "1to5", label: "1 to 5 min" },
  { value: "5to20", label: "5 to 20 min" },
  { value: "over20", label: "Over 20 min" },
];

const MB = 1024 * 1024;
const GB = 1024 * MB;

/** Same condition that enables Copy link / share controls (record fields). */
export function hasWatermarkedCopy(item: {
  status: string;
  processed_url?: string | null;
}): boolean {
  return item.status === "processed" && Boolean(item.processed_url);
}

export function filenameWithoutExtension(filename: string): string {
  const trimmed = filename.trim();
  const lastDot = trimmed.lastIndexOf(".");
  if (lastDot <= 0) return trimmed;
  return trimmed.slice(0, lastDot);
}

export function nameSortKey(filename: string): string {
  return filenameWithoutExtension(filename).toLocaleLowerCase();
}

/** Prefer content_type subtype (JPEG, MP4); else file extension. */
export function fileTypeLabel(
  contentType: string | null | undefined,
  filename: string,
): string {
  const mime = (contentType || "").toLowerCase().split(";")[0]?.trim() ?? "";
  if (mime.includes("/")) {
    const subtype = mime.split("/")[1] || "";
    if (subtype) {
      if (subtype === "jpeg" || subtype === "jpg") return "JPEG";
      if (subtype === "quicktime") return "MOV";
      if (subtype === "x-msvideo") return "AVI";
      return subtype.replace(/^x-/, "").toUpperCase();
    }
  }
  const ext = filename.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
  if (!ext) return "Unknown";
  if (ext === "jpg" || ext === "jpeg") return "JPEG";
  return ext.toUpperCase();
}

export function collectFileTypeLabels(
  items: Array<{ filename: string; content_type?: string | null }>,
): string[] {
  const set = new Set<string>();
  for (const item of items) {
    set.add(fileTypeLabel(item.content_type, item.filename));
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

export function sizeBucketForBytes(bytes: number | null | undefined): SizeBucket | null {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return null;
  if (bytes < 10 * MB) return "under10";
  if (bytes < 100 * MB) return "10to100";
  if (bytes < GB) return "100to1g";
  return "over1g";
}

export function lengthBucketForSeconds(
  seconds: number | null | undefined,
): LengthBucket | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return null;
  if (seconds < 60) return "under1";
  if (seconds < 5 * 60) return "1to5";
  if (seconds < 20 * 60) return "5to20";
  return "over20";
}

export function recordsHaveDuration(
  items: Array<{ duration?: number | null }>,
): boolean {
  return items.some(
    (item) => item.duration != null && Number.isFinite(item.duration) && item.duration >= 0,
  );
}

function startOfLocalYear(now: Date): Date {
  return new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
}

export function matchesDateFilter(
  iso: string | null | undefined,
  filter: DateFilter,
  now: Date = new Date(),
): boolean {
  if (filter === "all") return true;
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  if (filter === "year") return d >= startOfLocalYear(now);
  const days = filter === "7d" ? 7 : 30;
  const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return d >= cutoff;
}

export function matchesAnyDateFilter(
  iso: string | null | undefined,
  filters: DateFilter[],
  now: Date = new Date(),
): boolean {
  if (filters.length === 0) return true;
  return filters.some((f) => matchesDateFilter(iso, f, now));
}

export function matchesSearch(haystack: string, query: string): boolean {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return true;
  return haystack.toLocaleLowerCase().includes(q);
}

export function countPanelFilters(panel: PanelFilters): number {
  return (
    panel.fileTypes.length +
    panel.sizeBuckets.length +
    panel.dateFilters.length +
    panel.lengthBuckets.length
  );
}

export function panelFiltersActive(panel: PanelFilters): boolean {
  return countPanelFilters(panel) > 0;
}

export function sortLibraryItems<T extends { filename: string }>(
  items: T[],
  sort: SortOption,
  getDate: (item: T) => string | null | undefined,
  getFeatured?: (item: T) => boolean,
  getTitle?: (item: T) => string | null | undefined,
): T[] {
  const dateMs = (item: T): number => {
    const t = new Date(getDate(item) || 0).getTime();
    return Number.isFinite(t) ? t : 0;
  };
  const sortName = (item: T): string => {
    const titled = getTitle?.(item)?.trim();
    return nameSortKey(titled || item.filename);
  };
  const copy = [...items];
  copy.sort((a, b) => {
    if (sort === "featured") {
      const fa = getFeatured?.(a) ? 1 : 0;
      const fb = getFeatured?.(b) ? 1 : 0;
      if (fa !== fb) return fb - fa;
      // Secondary: newest first within featured / non-featured groups.
      return dateMs(b) - dateMs(a);
    }
    if (sort === "name_asc" || sort === "name_desc") {
      const cmp = sortName(a).localeCompare(sortName(b));
      return sort === "name_asc" ? cmp : -cmp;
    }
    const aOk = dateMs(a);
    const bOk = dateMs(b);
    return sort === "newest" ? bOk - aOk : aOk - bOk;
  });
  return copy;
}

export type LibraryFilterAccessors<T> = {
  getDate: (item: T) => string | null | undefined;
  getContentType: (item: T) => string | null | undefined;
  getBytes: (item: T) => number | null | undefined;
  getDurationSeconds?: (item: T) => number | null | undefined;
  getFeatured?: (item: T) => boolean;
  /** Optional display title for search and name sort. */
  getTitle?: (item: T) => string | null | undefined;
};

export function filterLibraryItems<T extends { filename: string }>(
  items: T[],
  opts: {
    query: string;
    panel: PanelFilters;
    sort: SortOption;
  } & LibraryFilterAccessors<T>,
): T[] {
  const typeSet = new Set(opts.panel.fileTypes);
  const sizeSet = new Set(opts.panel.sizeBuckets);
  const lengthSet = new Set(opts.panel.lengthBuckets);

  const filtered = items.filter((item) => {
    const titled = opts.getTitle?.(item)?.trim() || "";
    const searchHaystack = titled ? `${item.filename} ${titled}` : item.filename;
    if (!matchesSearch(searchHaystack, opts.query)) return false;
    if (!matchesAnyDateFilter(opts.getDate(item), opts.panel.dateFilters)) return false;

    if (typeSet.size > 0) {
      const label = fileTypeLabel(opts.getContentType(item), item.filename);
      if (!typeSet.has(label)) return false;
    }

    if (sizeSet.size > 0) {
      const bucket = sizeBucketForBytes(opts.getBytes(item));
      if (!bucket || !sizeSet.has(bucket)) return false;
    }

    if (lengthSet.size > 0 && opts.getDurationSeconds) {
      const bucket = lengthBucketForSeconds(opts.getDurationSeconds(item));
      if (!bucket || !lengthSet.has(bucket)) return false;
    }

    return true;
  });

  return sortLibraryItems(filtered, opts.sort, opts.getDate, opts.getFeatured, opts.getTitle);
}

export function libraryFiltersActive(opts: {
  query: string;
  panel: PanelFilters;
  sort: SortOption;
}): boolean {
  return (
    opts.query.trim().length > 0 ||
    panelFiltersActive(opts.panel) ||
    opts.sort !== "newest"
  );
}

export function toggleListValue<T extends string>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}
