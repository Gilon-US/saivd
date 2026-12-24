import exifr from "exifr";

export type OriginalMediaInfo = {
  createdDate: string | null;
  createdTime: string | null;
  lat: number | null;
  lng: number | null;
};

export type OriginalMediaBytes = Uint8Array | ArrayBuffer | Buffer;

const QT_EPOCH_MS = Date.UTC(1904, 0, 1);

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function asBytes(input: OriginalMediaBytes): Uint8Array {
  if (input instanceof Uint8Array) return input;
  return new Uint8Array(input);
}

function u32(buf: Uint8Array, offset: number): number {
  return ((buf[offset] << 24) | (buf[offset + 1] << 16) | (buf[offset + 2] << 8) | buf[offset + 3]) >>> 0;
}

function u64(buf: Uint8Array, offset: number): number {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return Number(view.getBigUint64(offset));
}

function ascii(buf: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...buf.subarray(offset, offset + length));
}

function fromExifDate(value: unknown): {date: string; time: string} | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return {
      date: `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`,
      time: `${pad(value.getHours())}:${pad(value.getMinutes())}`,
    };
  }
  if (typeof value !== "string") return null;
  const match = value.trim().match(/^(\d{4})[:\-](\d{2})[:\-](\d{2})[ T](\d{2}):(\d{2})/);
  if (!match) return null;
  return {date: `${match[1]}-${match[2]}-${match[3]}`, time: `${match[4]}:${match[5]}`};
}

function fromUtcDate(date: Date): {date: string; time: string} {
  return {
    date: `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`,
    time: `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} UTC`,
  };
}

function finiteCoord(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

type Box = {start: number; end: number};

function findBox(buf: Uint8Array, type: string, from = 0, to = buf.length): Box | null {
  let offset = from;
  while (offset + 8 <= to) {
    let size = u32(buf, offset);
    const name = ascii(buf, offset + 4, 4);
    let header = 8;
    if (size === 1) {
      if (offset + 16 > to) return null;
      size = u64(buf, offset + 8);
      header = 16;
    } else if (size === 0) {
      size = to - offset;
    }
    if (size < header || offset + size > to) return null;
    if (name === type) return {start: offset + header, end: offset + size};
    offset += size;
  }
  return null;
}

function mp4Created(buf: Uint8Array): {date: string; time: string} | null {
  const moov = findBox(buf, "moov");
  if (!moov) return null;
  const mvhd = findBox(buf, "mvhd", moov.start, moov.end);
  if (!mvhd || mvhd.start + 4 > mvhd.end) return null;
  const version = buf[mvhd.start];
  let seconds: number | null = null;
  if (version === 1 && mvhd.start + 12 <= mvhd.end) {
    seconds = u64(buf, mvhd.start + 4);
  } else if (mvhd.start + 8 <= mvhd.end) {
    seconds = u32(buf, mvhd.start + 4);
  }
  if (seconds == null || seconds <= 0) return null;
  const date = new Date(QT_EPOCH_MS + seconds * 1000);
  if (Number.isNaN(date.getTime())) return null;
  return fromUtcDate(date);
}

const ISO6709_CHUNK = 1024 * 1024;
const ISO6709_OVERLAP = 64;
const ISO6709_RE = /([+-]\d{1,2}(?:\.\d+)?)([+-]\d{1,3}(?:\.\d+)?)(?:[+-]\d+(?:\.\d+)?)?\//;

function coordsFromIso6709Match(match: RegExpMatchArray): {lat: number; lng: number} | null {
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return {lat, lng};
}

function decodeLatin1(buf: Uint8Array): string {
  const parts: string[] = [];
  const step = 8192;
  for (let i = 0; i < buf.length; i += step) {
    parts.push(String.fromCharCode(...buf.subarray(i, Math.min(buf.length, i + step))));
  }
  return parts.join("");
}

function iso6709(buf: Uint8Array): {lat: number; lng: number} | null {
  try {
    if (buf.length <= ISO6709_CHUNK) {
      const match = decodeLatin1(buf).match(ISO6709_RE);
      return match ? coordsFromIso6709Match(match) : null;
    }
    for (let start = 0; start < buf.length; start += ISO6709_CHUNK - ISO6709_OVERLAP) {
      const end = Math.min(buf.length, start + ISO6709_CHUNK);
      const match = decodeLatin1(buf.subarray(start, end)).match(ISO6709_RE);
      if (match) return coordsFromIso6709Match(match);
      if (end === buf.length) break;
    }
    return null;
  } catch {
    return null;
  }
}

async function imageInfo(buf: Uint8Array): Promise<OriginalMediaInfo> {
  const info: OriginalMediaInfo = {createdDate: null, createdTime: null, lat: null, lng: null};
  try {
    const parsed = await exifr.parse(buf, {reviveValues: false, gps: true});
    const when = fromExifDate(parsed?.DateTimeOriginal ?? parsed?.CreateDate ?? parsed?.DateTime);
    if (when) {
      info.createdDate = when.date;
      info.createdTime = when.time;
    }
    const lat = finiteCoord(parsed?.latitude);
    const lng = finiteCoord(parsed?.longitude);
    if (lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      info.lat = lat;
      info.lng = lng;
    }
  } catch {
    // Many originals have no EXIF block.
  }
  if (info.lat == null) {
    try {
      const gps = await exifr.gps(buf);
      const lat = finiteCoord(gps?.latitude);
      const lng = finiteCoord(gps?.longitude);
      if (lat != null && lng != null) {
        info.lat = lat;
        info.lng = lng;
      }
    } catch {
      // No GPS.
    }
  }
  return info;
}

function videoInfo(buf: Uint8Array): OriginalMediaInfo {
  const when = mp4Created(buf);
  const gps = iso6709(buf);
  return {
    createdDate: when?.date ?? null,
    createdTime: when?.time ?? null,
    lat: gps?.lat ?? null,
    lng: gps?.lng ?? null,
  };
}

export async function readOriginalMediaInfo(
  input: OriginalMediaBytes,
  kind: "video" | "image",
): Promise<OriginalMediaInfo> {
  const buf = asBytes(input);
  if (kind === "image") return imageInfo(buf);
  const video = videoInfo(buf);
  if (video.createdDate || video.lat != null) return video;
  const image = await imageInfo(buf);
  return {
    createdDate: video.createdDate ?? image.createdDate,
    createdTime: video.createdTime ?? image.createdTime,
    lat: video.lat ?? image.lat,
    lng: video.lng ?? image.lng,
  };
}

export async function readOriginalMediaInfoFromBlob(
  blob: Blob,
  kind: "video" | "image",
): Promise<OriginalMediaInfo> {
  return readOriginalMediaInfo(await blob.arrayBuffer(), kind);
}

export function formatCreatedLine(info: OriginalMediaInfo): string | null {
  const parts: string[] = [];
  if (info.createdDate && info.createdTime) parts.push(`Created ${info.createdDate} ${info.createdTime}`);
  else if (info.createdDate) parts.push(`Created ${info.createdDate}`);
  if (info.lat != null && info.lng != null) {
    parts.push(`${info.lat.toFixed(6)}, ${info.lng.toFixed(6)}`);
  }
  if (!parts.length) return null;
  return parts.join(" · ");
}

export function descriptionWithCreatedLine(existing: string | null | undefined, line: string): string {
  const current = existing ?? "";
  const rest = current.startsWith("Created ") ? current.split("\n").slice(1).join("\n") : current;
  return rest ? `${line}\n${rest}` : line;
}

export function mediaInfoFromConfirmBody(body: Record<string, unknown>): OriginalMediaInfo {
  const createdDate = typeof body.createdDate === "string" && body.createdDate.trim() ? body.createdDate.trim() : null;
  const createdTime = typeof body.createdTime === "string" && body.createdTime.trim() ? body.createdTime.trim() : null;
  const lat = finiteCoord(body.mediaLat);
  const lng = finiteCoord(body.mediaLng);
  return {
    createdDate,
    createdTime,
    lat: lat != null && Math.abs(lat) <= 90 ? lat : null,
    lng: lng != null && Math.abs(lng) <= 180 ? lng : null,
  };
}

export function mergeMediaInfo(primary: OriginalMediaInfo, fallback: OriginalMediaInfo): OriginalMediaInfo {
  return {
    createdDate: primary.createdDate ?? fallback.createdDate,
    createdTime: primary.createdTime ?? fallback.createdTime,
    lat: primary.lat ?? fallback.lat,
    lng: primary.lng ?? fallback.lng,
  };
}
