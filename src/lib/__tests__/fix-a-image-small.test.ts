/**
 * Fix A: images under 356px high — message length is min(100, rightSide.length).
 */
import {webcrypto} from "crypto";
import {readFileSync} from "fs";
import {join} from "path";
import {TextEncoder as NodeTextEncoder} from "util";

import {decodeRgbaFromPngBuffer} from "../image-png-decode";
import {
  blueRowSumsFromRgba,
  importRsaPublicKeyForVerify,
  verifyImageRegions,
} from "../image-watermark-verification";

const g = globalThis as unknown as {crypto?: Crypto; TextEncoder?: unknown};
if (!g.crypto?.subtle) {
  Object.defineProperty(globalThis, "crypto", {value: webcrypto, configurable: true});
}
if (typeof g.TextEncoder === "undefined") g.TextEncoder = NodeTextEncoder;

const FIXTURES = join(__dirname, "../../../docs/verification/fixtures");

function loadPng(name: string): ArrayBuffer {
  const png = readFileSync(join(FIXTURES, name));
  return png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength);
}

describe("Fix A – small image message length", () => {
  it("image_small_390x280.png verifies with test_public_key.pem (fails without Fix A)", async () => {
    const pem = readFileSync(join(FIXTURES, "test_public_key.pem"), "utf-8");
    const key = await importRsaPublicKeyForVerify(pem);
    const {width, height, rgba} = decodeRgbaFromPngBuffer(loadPng("image_small_390x280.png"));
    expect(height).toBe(280);
    const regions = blueRowSumsFromRgba(width, height, rgba);
    if ("error" in regions) throw new Error(regions.error);
    // H=280 → rightSide length 24; old code read 100 rows and failed.
    expect(regions.rightSide.length).toBe(24);
    const result = await verifyImageRegions(regions, {publicKey: key});
    expect(result).toEqual({ok: true, numericUserId: 25});
  });

  it("image_valid.png still verifies", async () => {
    const pem = readFileSync(join(FIXTURES, "test_public_key.pem"), "utf-8");
    const key = await importRsaPublicKeyForVerify(pem);
    const {width, height, rgba} = decodeRgbaFromPngBuffer(loadPng("image_valid.png"));
    const regions = blueRowSumsFromRgba(width, height, rgba);
    if ("error" in regions) throw new Error(regions.error);
    const result = await verifyImageRegions(regions, {publicKey: key});
    expect(result).toEqual({ok: true, numericUserId: 25});
  });

  it("390×280 with one blue value changed fails", async () => {
    const pem = readFileSync(join(FIXTURES, "test_public_key.pem"), "utf-8");
    const key = await importRsaPublicKeyForVerify(pem);
    const {width, height, rgba} = decodeRgbaFromPngBuffer(loadPng("image_small_390x280.png"));
    const copy = new Uint8ClampedArray(rgba);
    copy[2] = (copy[2] + 1) % 256;
    const regions = blueRowSumsFromRgba(width, height, copy);
    if ("error" in regions) throw new Error(regions.error);
    const result = await verifyImageRegions(regions, {publicKey: key});
    expect(result.ok).toBe(false);
  });
});
