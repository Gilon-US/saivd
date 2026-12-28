/** UI label for a stored file name or title. Shows the stem and drops a trailing extension. */
export function displayFileName(name: string | null | undefined): string {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return "";
  const lastDot = trimmed.lastIndexOf(".");
  if (lastDot > 0 && lastDot < trimmed.length - 1) return trimmed.slice(0, lastDot);
  return trimmed;
}

export function fileExtension(name: string): string {
  const trimmed = name.trim();
  const lastDot = trimmed.lastIndexOf(".");
  if (lastDot > 0 && lastDot < trimmed.length - 1) return trimmed.slice(lastDot);
  return "";
}

/** Keep the stored extension when the UI edits only the file stem. */
export function withFileExtension(stem: string, originalName: string): string {
  const ext = fileExtension(originalName);
  const trimmed = stem.trim();
  if (!ext) return trimmed;
  if (trimmed.toLowerCase().endsWith(ext.toLowerCase())) return trimmed;
  return `${trimmed}${ext}`;
}
