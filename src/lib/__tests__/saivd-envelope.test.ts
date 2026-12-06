/**
 * @jest-environment node
 */

import {CLEAR_HEADER_BYTES, decryptEnvelope, encryptEnvelopeBytes} from "../saivd-envelope";

const meta = {
  assetId: "11111111-1111-1111-1111-111111111111",
  version: "watermarked" as const,
  filename: "unique-watermark-name-xyz.mp4",
};

describe("saivd envelope", () => {
  it("round-trips bytes and keeps the filename out of the clear header", async () => {
    const plain = new TextEncoder().encode("watermarked-video-bytes");
    const {file, contentKey} = await encryptEnvelopeBytes(plain, meta);

    const header = file.subarray(0, CLEAR_HEADER_BYTES);
    expect(Buffer.from(header).includes(Buffer.from(meta.filename))).toBe(false);
    expect(Buffer.from(header).includes(Buffer.from(meta.assetId))).toBe(false);

    const opened = await decryptEnvelope(file, contentKey, meta);
    expect(Buffer.from(opened).toString()).toBe("watermarked-video-bytes");
  });

  it("rejects a filename that does not match the authenticated data", async () => {
    const plain = new TextEncoder().encode("watermarked-video-bytes");
    const {file, contentKey} = await encryptEnvelopeBytes(plain, meta);

    await expect(
      decryptEnvelope(file, contentKey, {...meta, filename: "other.mp4"}),
    ).rejects.toThrow();
  });

  it("rejects a tampered ciphertext byte", async () => {
    const plain = new TextEncoder().encode("watermarked-video-bytes");
    const {file, contentKey} = await encryptEnvelopeBytes(plain, meta);
    const tampered = new Uint8Array(file);
    tampered[CLEAR_HEADER_BYTES + 6] ^= 0xff;

    await expect(decryptEnvelope(tampered, contentKey, meta)).rejects.toThrow();
  });
});