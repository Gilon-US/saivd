import {createHash, randomUUID} from "crypto";
import sodium from "libsodium-wrappers";

/** Clear header magic. Asset id, filename, and SHA-256 are not in this header. */
export const ENVELOPE_MAGIC = new TextEncoder().encode("SAIVDENV");
export const ENVELOPE_VERSION = 1;
export const SECRETSTREAM_HEADER_BYTES = 24;
export const ENVELOPE_ID_BYTES = 16;
export const CLEAR_HEADER_BYTES = ENVELOPE_MAGIC.length + 1 + ENVELOPE_ID_BYTES + SECRETSTREAM_HEADER_BYTES;
export const PLAINTEXT_CHUNK_BYTES = 1024 * 1024;

export type EnvelopeVersion = "upload" | "watermarked";

export type EnvelopeMeta = {
  assetId: string;
  version: EnvelopeVersion;
  filename: string;
};

async function readySodium() {
  await sodium.ready;
  return sodium;
}

function lengthPrefixedUtf8(value: string): Uint8Array {
  const body = new TextEncoder().encode(value);
  const out = new Uint8Array(4 + body.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, body.length, false);
  out.set(body, 4);
  return out;
}

/** Canonical additional data: length-prefixed UTF-8 asset id, version, and filename. */
export function envelopeAdditionalData(meta: EnvelopeMeta): Uint8Array {
  const parts = [lengthPrefixedUtf8(meta.assetId), lengthPrefixedUtf8(meta.version), lengthPrefixedUtf8(meta.filename)];
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function envelopeIdBytes(envelopeId: string): Uint8Array {
  const hex = envelopeId.replace(/-/g, "");
  if (!/^[0-9a-fA-F]{32}$/.test(hex)) {
    throw new Error("Envelope id must be a UUID");
  }
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function buildClearHeader(envelopeId: string, secretstreamHeader: Uint8Array): Uint8Array {
  if (secretstreamHeader.length !== SECRETSTREAM_HEADER_BYTES) {
    throw new Error("Secretstream header must be 24 bytes");
  }
  const out = new Uint8Array(CLEAR_HEADER_BYTES);
  out.set(ENVELOPE_MAGIC, 0);
  out[ENVELOPE_MAGIC.length] = ENVELOPE_VERSION;
  out.set(envelopeIdBytes(envelopeId), ENVELOPE_MAGIC.length + 1);
  out.set(secretstreamHeader, ENVELOPE_MAGIC.length + 1 + ENVELOPE_ID_BYTES);
  return out;
}

export function frameCiphertext(ciphertext: Uint8Array): Uint8Array {
  const out = new Uint8Array(4 + ciphertext.length);
  new DataView(out.buffer).setUint32(0, ciphertext.length, false);
  out.set(ciphertext, 4);
  return out;
}

export function saivdDownloadName(filename: string, version: EnvelopeVersion): string {
  const stem = filename.replace(/\.[^/.]+$/, "").replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 120) || "video";
  const suffix = version === "watermarked" ? "-watermarked" : "";
  return `${stem}${suffix}.saivd`;
}

export class PlaintextChunker {
  private parts: Uint8Array[] = [];
  private offset = 0;
  private queued = 0;

  push(chunk: Uint8Array): Uint8Array[] {
    if (chunk.length === 0) return [];
    this.parts.push(chunk);
    this.queued += chunk.length;
    const full: Uint8Array[] = [];
    while (this.queued >= PLAINTEXT_CHUNK_BYTES) {
      const taken = this.take(PLAINTEXT_CHUNK_BYTES);
      if (!taken) break;
      full.push(taken);
    }
    return full;
  }

  finish(): Uint8Array {
    if (this.queued === 0) return new Uint8Array();
    return this.take(this.queued) ?? new Uint8Array();
  }

  private take(count: number): Uint8Array | null {
    if (this.queued < count) return null;
    const out = new Uint8Array(count);
    let filled = 0;
    while (filled < count) {
      const part = this.parts[0];
      const available = part.length - this.offset;
      const take = Math.min(available, count - filled);
      out.set(part.subarray(this.offset, this.offset + take), filled);
      filled += take;
      this.offset += take;
      this.queued -= take;
      if (this.offset >= part.length) {
        this.parts.shift();
        this.offset = 0;
      }
    }
    return out;
  }
}

export type EnvelopeSession = {
  envelopeId: string;
  contentKey: Uint8Array;
  clearHeader: Uint8Array;
  additionalData: Uint8Array;
  pushFramed: (plain: Uint8Array, final: boolean) => Uint8Array;
};

export async function beginEnvelope(meta: EnvelopeMeta, contentKey?: Uint8Array): Promise<EnvelopeSession> {
  const s = await readySodium();
  const key = contentKey ?? s.crypto_secretstream_xchacha20poly1305_keygen();
  const opened = s.crypto_secretstream_xchacha20poly1305_init_push(key);
  const envelopeId = randomUUID();
  const additionalData = envelopeAdditionalData(meta);
  return {
    envelopeId,
    contentKey: key,
    clearHeader: buildClearHeader(envelopeId, opened.header),
    additionalData,
    pushFramed(plain: Uint8Array, final: boolean) {
      const tag = final
        ? s.crypto_secretstream_xchacha20poly1305_TAG_FINAL
        : s.crypto_secretstream_xchacha20poly1305_TAG_MESSAGE;
      const cipher = s.crypto_secretstream_xchacha20poly1305_push(opened.state, plain, additionalData, tag);
      return frameCiphertext(cipher);
    },
  };
}

export function envelopeKek(): {kekId: string; key: Uint8Array} {
  const dedicated = process.env.SAIVD_ENVELOPE_KEK?.trim();
  if (dedicated) {
    const raw = Buffer.from(dedicated, "base64");
    if (raw.length !== 32) {
      throw new Error("SAIVD_ENVELOPE_KEK must be 32 bytes encoded as base64");
    }
    return {kekId: "env-v1", key: new Uint8Array(raw)};
  }
  const fallback = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!fallback) {
    throw new Error("Envelope key encryption is not configured");
  }
  return {
    kekId: "service-role-sha256",
    key: new Uint8Array(createHash("sha256").update(fallback).digest()),
  };
}

export async function wrapContentKey(contentKey: Uint8Array, kek: Uint8Array): Promise<{wrappedKey: string; nonce: string}> {
  const s = await readySodium();
  const nonce = s.randombytes_buf(s.crypto_secretbox_NONCEBYTES);
  const boxed = s.crypto_secretbox_easy(contentKey, nonce, kek);
  return {wrappedKey: Buffer.from(boxed).toString("base64"), nonce: Buffer.from(nonce).toString("base64")};
}

function readUint32(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset, false);
}

export async function decryptEnvelope(file: Uint8Array, contentKey: Uint8Array, meta: EnvelopeMeta): Promise<Uint8Array> {
  const s = await readySodium();
  if (file.length < CLEAR_HEADER_BYTES) {
    throw new Error("Envelope is truncated");
  }
  const magic = file.subarray(0, ENVELOPE_MAGIC.length);
  if (!magic.every((byte, index) => byte === ENVELOPE_MAGIC[index]) || file[ENVELOPE_MAGIC.length] !== ENVELOPE_VERSION) {
    throw new Error("Unsupported envelope");
  }
  const header = file.subarray(CLEAR_HEADER_BYTES - SECRETSTREAM_HEADER_BYTES, CLEAR_HEADER_BYTES);
  const state = s.crypto_secretstream_xchacha20poly1305_init_pull(header, contentKey);
  const ad = envelopeAdditionalData(meta);
  const plainParts: Uint8Array[] = [];
  let offset = CLEAR_HEADER_BYTES;
  let sawFinal = false;
  while (offset < file.length) {
    if (offset + 4 > file.length) throw new Error("Truncated frame");
    const length = readUint32(file, offset);
    offset += 4;
    if (length <= 0 || offset + length > file.length) throw new Error("Invalid frame");
    const cipher = file.subarray(offset, offset + length);
    offset += length;
    const pulled = s.crypto_secretstream_xchacha20poly1305_pull(state, cipher, ad);
    if (pulled === false) throw new Error("Authentication failed");
    if (sawFinal) throw new Error("Data after final frame");
    if (pulled.tag === s.crypto_secretstream_xchacha20poly1305_TAG_FINAL) {
      sawFinal = true;
      const digest = createHash("sha256");
      for (const part of plainParts) digest.update(part);
      const actual = digest.digest();
      if (pulled.message.length !== actual.length || !pulled.message.every((byte, index) => byte === actual[index])) {
        throw new Error("SHA-256 mismatch");
      }
    } else {
      plainParts.push(pulled.message);
    }
  }
  if (!sawFinal) throw new Error("Missing final frame");
  const total = plainParts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let write = 0;
  for (const part of plainParts) {
    out.set(part, write);
    write += part.length;
  }
  return out;
}

export async function encryptEnvelopeBytes(plain: Uint8Array, meta: EnvelopeMeta): Promise<{file: Uint8Array; contentKey: Uint8Array; sha256: Uint8Array}> {
  const session = await beginEnvelope(meta);
  const chunker = new PlaintextChunker();
  const frames: Uint8Array[] = [session.clearHeader];
  for (const full of chunker.push(plain)) {
    frames.push(session.pushFramed(full, false));
  }
  const rest = chunker.finish();
  if (rest.length > 0) frames.push(session.pushFramed(rest, false));
  const sha256 = new Uint8Array(createHash("sha256").update(plain).digest());
  frames.push(session.pushFramed(sha256, true));
  const total = frames.reduce((sum, part) => sum + part.length, 0);
  const file = new Uint8Array(total);
  let offset = 0;
  for (const frame of frames) {
    file.set(frame, offset);
    offset += frame.length;
  }
  return {file, contentKey: session.contentKey, sha256};
}
