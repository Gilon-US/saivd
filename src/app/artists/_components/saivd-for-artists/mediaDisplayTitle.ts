import {displayFileName} from "@/lib/display-file-name";

/**
 * Prefer bind-time title; otherwise filename. UI always shows the name without the extension.
 */
export function mediaDisplayTitle(
  item: {filename: string; title?: string | null},
  _opts?: {stripExtensionFallback?: boolean},
): string {
  const fromField = item.title?.trim();
  if (fromField) return displayFileName(fromField);
  return displayFileName(item.filename);
}
