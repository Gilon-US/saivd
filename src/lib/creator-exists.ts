/**
 * Cached "does this numeric id belong to an existing creator?" via the public-key API.
 * One lookup per id; failures are cached as false.
 */
import {fetchPublicKeyPem} from "@/lib/watermark-verification";

const cache = new Map<number, boolean>();
const inflight = new Map<number, Promise<boolean>>();

export function creatorExistsSync(id: number): boolean {
  return cache.get(id) === true;
}

/** Prefer when the caller already fetched the public key (e.g. PEM override / warm path). */
export function markCreatorExists(id: number, exists: boolean): void {
  cache.set(id, exists);
}

export async function creatorExists(id: number): Promise<boolean> {
  if (cache.has(id)) return cache.get(id)!;
  const pending = inflight.get(id);
  if (pending) return pending;
  const p = (async () => {
    try {
      await fetchPublicKeyPem(id);
      cache.set(id, true);
      return true;
    } catch {
      cache.set(id, false);
      return false;
    } finally {
      inflight.delete(id);
    }
  })();
  inflight.set(id, p);
  return p;
}

/** Test helper. */
export function clearCreatorExistsCache(): void {
  cache.clear();
  inflight.clear();
}
