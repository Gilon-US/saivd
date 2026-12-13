/**
 * Prefer bind-time title; otherwise filename (optionally without extension).
 */
export function mediaDisplayTitle(
  item: { filename: string; title?: string | null },
  opts?: { stripExtensionFallback?: boolean },
): string {
  const fromField = item.title?.trim();
  if (fromField) return fromField;
  const trimmed = item.filename.trim();
  if (!opts?.stripExtensionFallback) return trimmed;
  const lastDot = trimmed.lastIndexOf(".");
  if (lastDot > 0 && lastDot < trimmed.length - 1) {
    return trimmed.slice(0, lastDot);
  }
  return trimmed;
}
