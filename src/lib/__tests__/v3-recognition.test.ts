/**
 * Fix B: v3 when U/V id is null but signature verifies for userIdY.
 */
import {webcrypto} from "crypto";
import {readFileSync} from "fs";
import {join} from "path";
import {TextEncoder as NodeTextEncoder} from "util";

import {acceptV3Reading} from "../v3-recognition";
import {importPublicKeyFromPem} from "../watermark-verification";
import {verifyV3Signature, type V3FrameReading} from "../watermark-v3";

const g = globalThis as unknown as {crypto?: Crypto; TextEncoder?: unknown};
if (!g.crypto?.subtle) {
  Object.defineProperty(globalThis, "crypto", {value: webcrypto, configurable: true});
}
if (typeof g.TextEncoder === "undefined") g.TextEncoder = NodeTextEncoder;

const DIR = join(__dirname, "fixtures", "v3-real");
const expected = JSON.parse(readFileSync(join(DIR, "expected.json"), "utf-8")) as {
  frame_count: number;
  user_id: number;
  frames: Array<{expected: {signature_hex: string; signed_message: string}}>;
};

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

describe("Fix B – v3 recognition without U/V id", () => {
  const pem = readFileSync(join(DIR, "test_public_key.pem"), "utf-8");
  const signature = hexToBytes(expected.frames[0].expected.signature_hex);
  const frameCount = expected.frame_count;
  const userIdY = expected.user_id;

  const baseReading = (): V3FrameReading => ({
    layout: {
      rows: 30,
      cols: 53,
      payloadEnd: 50,
      ySigCapacity: 90,
      uvSigCapacity: 1107,
      uvPatches: 53,
      userIdCopiesPerPlane: 7,
      uvBits: 1555,
    },
    userId: userIdY,
    userIdY,
    userIdUv: null,
    signature,
    codewords: new Uint8Array(288),
  });

  it("accepts v3 when userIdUv is null and signature verifies for frameCount", async () => {
    const key = await importPublicKeyFromPem(pem);
    await expect(verifyV3Signature(key, signature, frameCount, userIdY)).resolves.toBe(true);

    const accepted = await acceptV3Reading(baseReading(), frameCount, async () => key);
    expect(accepted).not.toBeNull();
    expect(accepted!.creatorId).toBe(userIdY);
    expect(accepted!.userIdUv).toBeNull();
  });

  it("rejects when frameCount is wrong (59 vs 151)", async () => {
    const key = await importPublicKeyFromPem(pem);
    await expect(verifyV3Signature(key, signature, 59, userIdY)).resolves.toBe(false);

    const accepted = await acceptV3Reading(baseReading(), 59, async () => key);
    expect(accepted).toBeNull();
  });
});
