/**
 * Opt-in “On profile” featuring for artist media.
 *
 * Source of truth: `show_on_profile` on each video/image row (API).
 * localStorage is only a fallback when the server field is absent (migration not
 * applied yet) or a write fails transiently.
 */

"use client";

import { useCallback, useEffect, useState } from "react";

export type OnProfileMediaKind = "video" | "image";

export type OnProfileItem = {
  id: string;
  show_on_profile?: boolean | null;
  on_profile?: boolean | null;
  featured_on_profile?: boolean | null;
};

const STORAGE_PREFIX = "saivd.artists.onProfile.v1";
const CHANGE_EVENT = "saivd-on-profile-featured-change";

type StoreMap = Record<string, boolean>;

function storageKey(ownerId: string): string {
  return `${STORAGE_PREFIX}:${ownerId}`;
}

function readStore(ownerId: string): StoreMap {
  if (typeof window === "undefined" || !ownerId) return {};
  try {
    const raw = window.localStorage.getItem(storageKey(ownerId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoreMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeStore(ownerId: string, map: StoreMap): void {
  if (typeof window === "undefined" || !ownerId) return;
  try {
    window.localStorage.setItem(storageKey(ownerId), JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { ownerId } }));
  } catch {
    // Quota / private mode — React overrides still cover this session.
  }
}

function itemKey(kind: OnProfileMediaKind, id: string): string {
  return `${kind}:${id}`;
}

/** Server field when present on the list payload. */
export function readServerOnProfileFlag(item: OnProfileItem): boolean | undefined {
  if (typeof item.show_on_profile === "boolean") return item.show_on_profile;
  if (typeof item.on_profile === "boolean") return item.on_profile;
  if (typeof item.featured_on_profile === "boolean") return item.featured_on_profile;
  return undefined;
}

function readFallbackFlag(
  kind: OnProfileMediaKind,
  id: string,
  ownerId: string | null | undefined,
): boolean {
  if (!ownerId) return false;
  return readStore(ownerId)[itemKey(kind, id)] === true;
}

/**
 * Whether this item is featured on the profile.
 * Prefers the server boolean; falls back to localStorage only if missing.
 */
export function isFeaturedOnProfile(
  item: OnProfileItem,
  kind: OnProfileMediaKind,
  ownerId: string | null | undefined,
): boolean {
  const server = readServerOnProfileFlag(item);
  if (server !== undefined) return server;
  return readFallbackFlag(kind, item.id, ownerId);
}

function mirrorFallback(
  kind: OnProfileMediaKind,
  ids: string[],
  featured: boolean,
  ownerId: string | null | undefined,
): void {
  if (!ownerId || ids.length === 0) return;
  const map = readStore(ownerId);
  for (const id of ids) {
    const key = itemKey(kind, id);
    if (featured) map[key] = true;
    else delete map[key];
  }
  writeStore(ownerId, map);
}

async function patchShowOnProfile(
  kind: OnProfileMediaKind,
  ids: string[],
  show_on_profile: boolean,
): Promise<{ ok: boolean; updatedIds: string[] }> {
  const res = await fetch("/api/media/show-on-profile", {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, ids, show_on_profile }),
  });
  const json = (await res.json().catch(() => null)) as {
    success?: boolean;
    data?: { updatedIds?: string[] };
  } | null;
  if (!res.ok || !json?.success) {
    return { ok: false, updatedIds: [] };
  }
  return { ok: true, updatedIds: json.data?.updatedIds ?? [] };
}

/** React hook: server writes + optimistic overrides; localStorage fallback only. */
export function useOnProfileFeatured(
  ownerId: string | null | undefined,
  options?: { onAfterWrite?: () => void },
) {
  const onAfterWrite = options?.onAfterWrite;
  const [revision, setRevision] = useState(0);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!ownerId) return;
    const bump = () => setRevision((n) => n + 1);
    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKey(ownerId)) bump();
    };
    const onLocal = (e: Event) => {
      const detail = (e as CustomEvent<{ ownerId?: string }>).detail;
      if (!detail?.ownerId || detail.ownerId === ownerId) bump();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(CHANGE_EVENT, onLocal as EventListener);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CHANGE_EVENT, onLocal as EventListener);
    };
  }, [ownerId]);

  const isFeatured = useCallback(
    (item: OnProfileItem, kind: OnProfileMediaKind) => {
      void revision;
      const key = itemKey(kind, item.id);
      if (Object.prototype.hasOwnProperty.call(overrides, key)) {
        return overrides[key] === true;
      }
      return isFeaturedOnProfile(item, kind, ownerId);
    },
    [ownerId, revision, overrides],
  );

  const setFeatured = useCallback(
    async (kind: OnProfileMediaKind, id: string, featured: boolean) => {
      const key = itemKey(kind, id);
      setOverrides((prev) => ({ ...prev, [key]: featured }));
      setRevision((n) => n + 1);

      const result = await patchShowOnProfile(kind, [id], featured);
      if (!result.ok) {
        // Column / API unavailable — keep optimistic UI via localStorage fallback.
        mirrorFallback(kind, [id], featured, ownerId);
      } else {
        // Mirror for offline/fallback readers; server remains source of truth on refresh.
        mirrorFallback(kind, result.updatedIds.length ? result.updatedIds : [id], featured, ownerId);
      }
      onAfterWrite?.();
    },
    [ownerId, onAfterWrite],
  );

  const setFeaturedBulk = useCallback(
    async (kind: OnProfileMediaKind, ids: string[], featured: boolean) => {
      if (ids.length === 0) return;
      setOverrides((prev) => {
        const next = { ...prev };
        for (const id of ids) next[itemKey(kind, id)] = featured;
        return next;
      });
      setRevision((n) => n + 1);

      const result = await patchShowOnProfile(kind, ids, featured);
      if (!result.ok) {
        mirrorFallback(kind, ids, featured, ownerId);
      } else {
        mirrorFallback(kind, result.updatedIds.length ? result.updatedIds : ids, featured, ownerId);
      }
      onAfterWrite?.();
    },
    [ownerId, onAfterWrite],
  );

  return { revision, isFeatured, setFeatured, setFeaturedBulk };
}

/** @deprecated Prefer useOnProfileFeatured.setFeatured — sync localStorage-only write. */
export function setFeaturedOnProfile(
  kind: OnProfileMediaKind,
  id: string,
  featured: boolean,
  ownerId: string | null | undefined,
): void {
  mirrorFallback(kind, [id], featured, ownerId);
}

/** @deprecated Prefer useOnProfileFeatured.setFeaturedBulk */
export function setFeaturedOnProfileBulk(
  kind: OnProfileMediaKind,
  ids: string[],
  featured: boolean,
  ownerId: string | null | undefined,
): void {
  mirrorFallback(kind, ids, featured, ownerId);
}
