/**
 * Shared types + confirm payload helpers for bind-time C2PA / location fields.
 * Client inspection lives under artists; hooks and confirm routes use this module.
 */

export const LOCATION_VISIBILITIES = ["hidden", "city", "exact"] as const;
export type LocationVisibility = (typeof LOCATION_VISIBILITIES)[number];

export const LOCATION_SOURCES = ["c2pa", "exif", "device", "manual"] as const;
export type LocationSource = (typeof LOCATION_SOURCES)[number];

/** Persisted C2PA inspection outcome for the ORIGINAL file at bind time. */
export const C2PA_STATUSES = ["none", "found", "valid", "tampered"] as const;
export type C2paStatus = (typeof C2PA_STATUSES)[number];

export type MediaProvenanceFields = {
  location_lat?: number | null;
  location_lng?: number | null;
  location_label?: string | null;
  location_visibility?: LocationVisibility | null;
  location_source?: LocationSource | null;
  c2pa_status?: C2paStatus | null;
  c2pa_issuer?: string | null;
};

/** Client → confirm body (camelCase). Omit empty keys so pre-migration uploads work. */
export type MediaProvenanceConfirmInput = {
  locationLat?: number | null;
  locationLng?: number | null;
  locationLabel?: string | null;
  locationVisibility?: LocationVisibility | null;
  locationSource?: LocationSource | null;
  c2paStatus?: C2paStatus | null;
  c2paIssuer?: string | null;
};

function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function optionalFiniteNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value;
}

function optionalEnum<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  if (typeof value !== "string") return null;
  return (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

/** Parse confirm JSON fields; invalid values become null. */
export function parseProvenanceFromConfirmBody(body: Record<string, unknown>): {
  locationLat: number | null;
  locationLng: number | null;
  locationLabel: string | null;
  locationVisibility: LocationVisibility | null;
  locationSource: LocationSource | null;
  c2paStatus: C2paStatus | null;
  c2paIssuer: string | null;
} {
  return {
    locationLat: optionalFiniteNumber(body.locationLat),
    locationLng: optionalFiniteNumber(body.locationLng),
    locationLabel: optionalText(body.locationLabel)?.slice(0, 200) ?? null,
    locationVisibility: optionalEnum(body.locationVisibility, LOCATION_VISIBILITIES),
    locationSource: optionalEnum(body.locationSource, LOCATION_SOURCES),
    c2paStatus: optionalEnum(body.c2paStatus, C2PA_STATUSES),
    c2paIssuer: optionalText(body.c2paIssuer)?.slice(0, 300) ?? null,
  };
}

/**
 * Merge into an insert row only when non-empty so DBs without the migration
 * still accept confirms that omit provenance.
 */
export function applyProvenanceToInsertRow(
  row: Record<string, unknown>,
  parsed: ReturnType<typeof parseProvenanceFromConfirmBody>
): void {
  const hasCoords =
    parsed.locationLat !== null &&
    parsed.locationLng !== null &&
    Math.abs(parsed.locationLat) <= 90 &&
    Math.abs(parsed.locationLng) <= 180;
  const hasLabel = parsed.locationLabel !== null;
  if (hasCoords) {
    row.location_lat = parsed.locationLat;
    row.location_lng = parsed.locationLng;
  }
  if (hasLabel) row.location_label = parsed.locationLabel;
  if (hasCoords || hasLabel) {
    row.location_visibility = parsed.locationVisibility ?? "hidden";
    if (parsed.locationSource) row.location_source = parsed.locationSource;
  }
  // Persist meaningful C2PA outcomes only (null/omit = treat as none in UI).
  if (parsed.c2paStatus && parsed.c2paStatus !== "none") {
    row.c2pa_status = parsed.c2paStatus;
  }
  if (parsed.c2paIssuer) row.c2pa_issuer = parsed.c2paIssuer;
}

/** Build confirm JSON fragment — only keys with values worth persisting. */
export function provenanceConfirmPayload(
  input: MediaProvenanceConfirmInput | null | undefined
): Record<string, unknown> {
  if (!input) return {};
  const out: Record<string, unknown> = {};
  const lat = optionalFiniteNumber(input.locationLat);
  const lng = optionalFiniteNumber(input.locationLng);
  const label = optionalText(input.locationLabel);
  const hasCoords =
    lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  if (hasCoords) {
    out.locationLat = lat;
    out.locationLng = lng;
  }
  if (label) out.locationLabel = label.slice(0, 200);
  if (hasCoords || label) {
    out.locationVisibility =
      optionalEnum(input.locationVisibility, LOCATION_VISIBILITIES) ?? "hidden";
    const source = optionalEnum(input.locationSource, LOCATION_SOURCES);
    if (source) out.locationSource = source;
  }
  const status = optionalEnum(input.c2paStatus, C2PA_STATUSES);
  if (status && status !== "none") out.c2paStatus = status;
  const issuer = optionalText(input.c2paIssuer);
  if (issuer) out.c2paIssuer = issuer.slice(0, 300);
  return out;
}

export function c2paStatusLabel(status: C2paStatus | null | undefined): string {
  switch (status) {
    case "valid":
      return "Valid";
    case "tampered":
      return "Tampered";
    case "found":
      return "Found";
    case "none":
    default:
      return "None found";
  }
}

export function locationVisibilityLabel(
  visibility: LocationVisibility | null | undefined
): string {
  switch (visibility) {
    case "city":
      return "City (opt-in)";
    case "exact":
      return "Exact (opt-in)";
    case "hidden":
    default:
      return "Hidden";
  }
}

/** Owner work-page line for location (always allowed to see own exact coords). */
export function formatOwnerLocationLine(fields: MediaProvenanceFields): string | null {
  const label = fields.location_label?.trim() || null;
  const lat = fields.location_lat;
  const lng = fields.location_lng;
  const hasCoords =
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng);
  if (!label && !hasCoords) return null;
  const vis = locationVisibilityLabel(fields.location_visibility ?? "hidden");
  const coords = hasCoords ? `${lat!.toFixed(5)}, ${lng!.toFixed(5)}` : null;
  if (label && coords) return `${label} (${coords}) · ${vis}`;
  if (label) return `${label} · ${vis}`;
  return `${coords} · ${vis}`;
}
