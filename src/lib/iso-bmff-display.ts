/** Rotation-aware display geometry from ISO-BMFF / QuickTime originals. */

export type IsoBmffDisplayInfo = {
  codedWidth: number;
  codedHeight: number;
  rotation: number;
  sar: string;
  displayAspect: number;
};

type Box = {start: number; end: number; type: string; header: number};

function u16(buf: Uint8Array, offset: number): number {
  return (buf[offset] << 8) | buf[offset + 1];
}

function u32(buf: Uint8Array, offset: number): number {
  return ((buf[offset] << 24) | (buf[offset + 1] << 16) | (buf[offset + 2] << 8) | buf[offset + 3]) >>> 0;
}

function i32(buf: Uint8Array, offset: number): number {
  return u32(buf, offset) | 0;
}

function u64(buf: Uint8Array, offset: number): number {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return Number(view.getBigUint64(offset));
}

function ascii(buf: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...buf.subarray(offset, offset + length));
}

function readBox(buf: Uint8Array, offset: number, limit: number): Box | null {
  if (offset + 8 > limit) return null;
  let size = u32(buf, offset);
  const type = ascii(buf, offset + 4, 4);
  let header = 8;
  if (size === 1) {
    if (offset + 16 > limit) return null;
    size = u64(buf, offset + 8);
    header = 16;
  } else if (size === 0) {
    size = limit - offset;
  }
  if (size < header || offset + size > limit) return null;
  return {start: offset + header, end: offset + size, type, header};
}

function findChild(buf: Uint8Array, type: string, from: number, to: number): Box | null {
  let offset = from;
  while (offset + 8 <= to) {
    const box = readBox(buf, offset, to);
    if (!box) return null;
    if (box.type === type) return box;
    offset = box.end;
  }
  return null;
}

function childBoxes(buf: Uint8Array, from: number, to: number): Box[] {
  const boxes: Box[] = [];
  let offset = from;
  while (offset + 8 <= to) {
    const box = readBox(buf, offset, to);
    if (!box) break;
    boxes.push(box);
    offset = box.end;
  }
  return boxes;
}

function rotationFromMatrix(buf: Uint8Array, offset: number): number {
  if (offset + 36 > buf.length) return 0;
  const a = i32(buf, offset) / 65536;
  const b = i32(buf, offset + 4) / 65536;
  const angle = Math.round((Math.atan2(b, a) * 180) / Math.PI);
  const normalized = ((angle % 360) + 360) % 360;
  if (normalized === 90) return 90;
  if (normalized === 180) return 180;
  if (normalized === 270) return -90;
  return 0;
}

function parseTkhd(buf: Uint8Array, box: Box): {rotation: number; width: number; height: number} | null {
  if (box.start + 4 > box.end) return null;
  const version = buf[box.start];
  const matrixOffset = version === 1 ? box.start + 52 : box.start + 40;
  const sizeOffset = matrixOffset + 36;
  if (sizeOffset + 8 > box.end) return null;
  return {
    rotation: rotationFromMatrix(buf, matrixOffset),
    width: u32(buf, sizeOffset) / 65536,
    height: u32(buf, sizeOffset + 4) / 65536,
  };
}

function parsePasp(buf: Uint8Array, from: number, to: number): string | null {
  const pasp = findChild(buf, "pasp", from, to);
  if (!pasp || pasp.start + 8 > pasp.end) return null;
  const num = u32(buf, pasp.start);
  const den = u32(buf, pasp.start + 4);
  if (num <= 0 || den <= 0) return null;
  return `${num}:${den}`;
}

function parseStsd(buf: Uint8Array, box: Box): {width: number; height: number; sar: string} | null {
  if (box.start + 8 > box.end) return null;
  const entryStart = box.start + 8;
  const entry = readBox(buf, entryStart, box.end);
  if (!entry || entry.start + 28 > entry.end) return null;
  const width = u16(buf, entry.start + 24);
  const height = u16(buf, entry.start + 26);
  if (width <= 0 || height <= 0) return null;
  const sar = parsePasp(buf, entry.start + 78, entry.end) ?? "1:1";
  return {width, height, sar};
}

function isVideoTrack(buf: Uint8Array, trak: Box): boolean {
  const mdia = findChild(buf, "mdia", trak.start, trak.end);
  if (!mdia) return false;
  const hdlr = findChild(buf, "hdlr", mdia.start, mdia.end);
  if (!hdlr || hdlr.start + 12 > hdlr.end) return false;
  return ascii(buf, hdlr.start + 8, 4) === "vide";
}

function displayAspect(codedWidth: number, codedHeight: number, sar: string, rotation: number): number | null {
  if (codedWidth <= 0 || codedHeight <= 0) return null;
  let sarNum = 1;
  let sarDen = 1;
  if (sar.includes(":")) {
    const [n, d] = sar.split(":").map((v) => Number(v.trim()));
    if (Number.isFinite(n) && Number.isFinite(d) && n > 0 && d > 0) {
      sarNum = n;
      sarDen = d;
    }
  }
  const codedAspect = ((codedWidth * sarNum) / sarDen) / codedHeight;
  if (!Number.isFinite(codedAspect) || codedAspect <= 0) return null;
  const swapped = Math.abs(rotation) % 180 === 90;
  return swapped ? 1 / codedAspect : codedAspect;
}

export function displayInfoFromIsoBmff(input: Uint8Array | ArrayBuffer): IsoBmffDisplayInfo | null {
  const buf = input instanceof Uint8Array ? input : new Uint8Array(input);
  const moov = findChild(buf, "moov", 0, buf.length);
  if (!moov) return null;

  for (const trak of childBoxes(buf, moov.start, moov.end).filter((box) => box.type === "trak")) {
    if (!isVideoTrack(buf, trak)) continue;
    const tkhdBox = findChild(buf, "tkhd", trak.start, trak.end);
    const mdia = findChild(buf, "mdia", trak.start, trak.end);
    const minf = mdia ? findChild(buf, "minf", mdia.start, mdia.end) : null;
    const stbl = minf ? findChild(buf, "stbl", minf.start, minf.end) : null;
    const stsdBox = stbl ? findChild(buf, "stsd", stbl.start, stbl.end) : null;
    const tkhd = tkhdBox ? parseTkhd(buf, tkhdBox) : null;
    const stsd = stsdBox ? parseStsd(buf, stsdBox) : null;
    const codedWidth = stsd?.width || tkhd?.width || 0;
    const codedHeight = stsd?.height || tkhd?.height || 0;
    const rotation = tkhd?.rotation ?? 0;
    const sar = stsd?.sar ?? "1:1";
    const aspect = displayAspect(codedWidth, codedHeight, sar, rotation);
    if (aspect == null) continue;
    return {codedWidth, codedHeight, rotation, sar, displayAspect: aspect};
  }
  return null;
}

export function displayAspectFromIsoBmff(input: Uint8Array | ArrayBuffer): number | null {
  return displayInfoFromIsoBmff(input)?.displayAspect ?? null;
}
