/**
 * Predetermined content categories for bind + discover.
 * Slugs are stable IDs for future persistence (videos/images.category).
 * Do not reorder without product approval — order is the product list.
 */
export const CONTENT_CATEGORIES = [
  { slug: "comedy", label: "Comedy" },
  { slug: "music", label: "Music" },
  { slug: "film", label: "Film" },
  { slug: "documentary", label: "Documentary" },
  { slug: "news", label: "News" },
  { slug: "celebrity-and-entertainment", label: "Celebrity and entertainment" },
  { slug: "portrait", label: "Portrait" },
  { slug: "fashion", label: "Fashion" },
  { slug: "sports", label: "Sports" },
  { slug: "art-and-design", label: "Art and design" },
] as const;

export type ContentCategorySlug = (typeof CONTENT_CATEGORIES)[number]["slug"];

export type ContentCategory = (typeof CONTENT_CATEGORIES)[number];

export function isContentCategorySlug(value: string): value is ContentCategorySlug {
  return CONTENT_CATEGORIES.some((c) => c.slug === value);
}

export function contentCategoryLabel(slug: ContentCategorySlug): string {
  const found = CONTENT_CATEGORIES.find((c) => c.slug === slug);
  return found?.label ?? slug;
}
