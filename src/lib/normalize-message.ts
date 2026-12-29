/** User-facing text for a failed normalize start. Avoid raw HTTP status phrases. */
export function normalizeStartFailureMessage(
  status: number,
  payload: {detail?: string; message?: string} | null,
  statusText: string,
): string {
  const raw = `${payload?.detail ?? ""} ${payload?.message ?? ""} ${statusText}`.toLowerCase();
  if (status === 503 || raw.includes("service temporarily unavailable") || raw.includes("service unavailable")) {
    return "Preparation service is temporarily unavailable. Try again.";
  }
  const detail = payload?.detail?.trim() || payload?.message?.trim();
  if (detail) return detail;
  return "Preparation failed. Try again.";
}
