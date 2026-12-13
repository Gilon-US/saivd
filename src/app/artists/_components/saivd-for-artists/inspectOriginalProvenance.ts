/**
 * Browser-only inspection of the ORIGINAL file chosen at bind time.
 * - C2PA via @contentauth/c2pa-web (inline WASM)
 * - Image EXIF GPS via exifr
 * Does not call APIs; results are passed through confirm.
 */

import type {
  C2paStatus,
  LocationSource,
  MediaProvenanceConfirmInput,
} from "@/lib/media-provenance";

export type DetectedLocation = {
  lat: number;
  lng: number;
  source: LocationSource;
};

export type ProvenanceInspection = {
  c2paStatus: C2paStatus;
  c2paIssuer: string | null;
  /** GPS from C2PA assertions and/or image EXIF (prefer C2PA when both). */
  detectedLocation: DetectedLocation | null;
  inspecting: boolean;
  error: string | null;
};

let c2paPromise: Promise<unknown> | null = null;

async function getC2pa(): Promise<{
  createC2pa: () => Promise<unknown>;
  Reader: {
    fromBlob: (
      c2pa: unknown,
      format: string | undefined,
      blob: Blob
    ) => Promise<{
      manifestStore: () => Promise<Record<string, unknown> | null>;
      free: () => Promise<void>;
    } | null>;
  };
}> {
  // Inline WASM avoids hosting a separate .wasm asset in Next/Netlify.
  const mod = await import("@contentauth/c2pa-web/inline");
  return mod as unknown as Awaited<ReturnType<typeof getC2pa>>;
}

async function sharedC2pa(): Promise<unknown> {
  if (!c2paPromise) {
    c2paPromise = getC2pa().then((m) => m.createC2pa());
  }
  return c2paPromise;
}

function isFailureStatus(code: unknown): boolean {
  if (typeof code !== "string") return false;
  const lower = code.toLowerCase();
  return (
    lower.includes("failure") ||
    lower.includes("error") ||
    lower.includes("mismatch") ||
    lower.includes("invalid") ||
    lower.includes("tamper") ||
    lower.startsWith("claim.hasheduri") ||
    lower.includes("hash.mismatch")
  );
}

function collectGpsFromUnknown(node: unknown, depth = 0): {lat: number; lng: number} | null {
  if (depth > 8 || node == null) return null;
  if (typeof node !== "object") return null;
  const obj = node as Record<string, unknown>;

  const latKeys = ["GPSLatitude", "gpsLatitude", "latitude", "lat", "Latitude"];
  const lngKeys = ["GPSLongitude", "gpsLongitude", "longitude", "lng", "lon", "Longitude"];

  let lat: number | null = null;
  let lng: number | null = null;
  for (const k of latKeys) {
    const v = obj[k];
    if (typeof v === "number" && Number.isFinite(v)) lat = v;
  }
  for (const k of lngKeys) {
    const v = obj[k];
    if (typeof v === "number" && Number.isFinite(v)) lng = v;
  }
  if (lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    return {lat, lng};
  }

  // EXIF-style nested GPS
  const gps = obj.GPS ?? obj.gps ?? obj.exif ?? obj["stds.exif"] ?? obj["c2pa.exif"];
  if (gps && typeof gps === "object") {
    const nested = collectGpsFromUnknown(gps, depth + 1);
    if (nested) return nested;
  }

  for (const value of Object.values(obj)) {
    if (value && typeof value === "object") {
      const nested = collectGpsFromUnknown(value, depth + 1);
      if (nested) return nested;
    }
  }
  return null;
}

function mapValidationState(store: Record<string, unknown> | null): C2paStatus {
  if (!store) return "none";
  const state = store.validation_state;
  if (state === "Invalid") return "tampered";
  if (state === "Valid" || state === "Trusted") return "valid";

  const results = store.validation_results as
    | {activeManifest?: {failure?: unknown[]}; failure?: unknown[]}
    | null
    | undefined;
  const failures =
    results?.activeManifest?.failure ??
    results?.failure ??
    (Array.isArray(store.validation_status) ? store.validation_status : null);
  if (Array.isArray(failures) && failures.length > 0) {
    const hasHard = failures.some((f) => {
      if (!f || typeof f !== "object") return false;
      return isFailureStatus((f as {code?: unknown}).code);
    });
    if (hasHard) return "tampered";
  }

  // Manifest present but trust/state inconclusive (common without trust anchors).
  return "found";
}

function issuerFromStore(store: Record<string, unknown> | null): string | null {
  if (!store) return null;
  const activeLabel =
    typeof store.active_manifest === "string" ? store.active_manifest : null;
  const manifests = store.manifests as Record<string, Record<string, unknown>> | undefined;
  const active =
    (activeLabel && manifests?.[activeLabel]) ||
    (manifests ? Object.values(manifests)[0] : null);
  if (!active) return null;

  const info = active.claim_generator_info;
  if (Array.isArray(info) && info[0] && typeof info[0] === "object") {
    const name = (info[0] as {name?: unknown}).name;
    if (typeof name === "string" && name.trim()) return name.trim().slice(0, 300);
  }
  if (typeof active.claim_generator === "string" && active.claim_generator.trim()) {
    return active.claim_generator.trim().slice(0, 300);
  }
  const sig = active.signature_info as {issuer?: unknown} | undefined;
  if (typeof sig?.issuer === "string" && sig.issuer.trim()) {
    return sig.issuer.trim().slice(0, 300);
  }
  return null;
}

async function inspectC2pa(file: File): Promise<{
  status: C2paStatus;
  issuer: string | null;
  location: DetectedLocation | null;
  error: string | null;
}> {
  try {
    const {Reader} = await getC2pa();
    const c2pa = await sharedC2pa();
    const reader = await Reader.fromBlob(c2pa, file.type || undefined, file);
    if (!reader) {
      return {status: "none", issuer: null, location: null, error: null};
    }
    try {
      const store = (await reader.manifestStore()) as Record<string, unknown> | null;
      const status = mapValidationState(store);
      const issuer = issuerFromStore(store);
      const gps = collectGpsFromUnknown(store);
      const location: DetectedLocation | null = gps
        ? {lat: gps.lat, lng: gps.lng, source: "c2pa"}
        : null;
      return {status, issuer, location, error: null};
    } finally {
      await reader.free().catch(() => undefined);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "C2PA inspection failed";
    // Treat hard failures as none/error for UX — don't block bind.
    return {status: "none", issuer: null, location: null, error: message};
  }
}

async function inspectExifGps(file: File): Promise<DetectedLocation | null> {
  if (!file.type.startsWith("image/")) return null;
  try {
    const exifr = await import("exifr");
    const gps = await exifr.gps(file);
    if (
      gps &&
      typeof gps.latitude === "number" &&
      typeof gps.longitude === "number" &&
      Number.isFinite(gps.latitude) &&
      Number.isFinite(gps.longitude)
    ) {
      return {lat: gps.latitude, lng: gps.longitude, source: "exif"};
    }
  } catch {
    // ignore — many images have no EXIF GPS
  }
  return null;
}

/** Inspect primary bind file for C2PA + GPS. Safe to call repeatedly. */
export async function inspectOriginalProvenance(file: File): Promise<ProvenanceInspection> {
  const [c2pa, exifLoc] = await Promise.all([inspectC2pa(file), inspectExifGps(file)]);
  const detectedLocation = c2pa.location ?? exifLoc;
  return {
    c2paStatus: c2pa.status,
    c2paIssuer: c2pa.issuer,
    detectedLocation,
    inspecting: false,
    error: c2pa.error,
  };
}

export function buildProvenanceConfirmInput(args: {
  c2paStatus: C2paStatus;
  c2paIssuer: string | null;
  locationLat: number | null;
  locationLng: number | null;
  locationLabel: string;
  locationVisibility: "hidden" | "city" | "exact";
  locationSource: LocationSource | null;
}): MediaProvenanceConfirmInput {
  return {
    c2paStatus: args.c2paStatus,
    c2paIssuer: args.c2paIssuer,
    locationLat: args.locationLat,
    locationLng: args.locationLng,
    locationLabel: args.locationLabel.trim() || null,
    locationVisibility: args.locationVisibility,
    locationSource: args.locationSource,
  };
}

export async function requestDeviceLocation(): Promise<DetectedLocation | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return null;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          source: "device",
        });
      },
      () => resolve(null),
      {enableHighAccuracy: false, timeout: 12000, maximumAge: 60_000}
    );
  });
}
