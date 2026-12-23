import {extractKeyFromUrl} from "@/lib/wasabi-urls";

export function storageKeyFromRef(ref: string | null | undefined): string | null {
  if (!ref) return null;
  const trimmed = ref.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) return trimmed.replace(/^\/+/, "");
  return extractKeyFromUrl(trimmed);
}

export function creatorStoragePrefixes(userId: string): string[] {
  return [`videos/${userId}/`, `images/${userId}/`, `avatars/${userId}/`, `logos/${userId}/`, `envelopes/${userId}/`];
}
