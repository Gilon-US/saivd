/**
 * Gate 2: docs/verification fixtures v3_valid_1080.mp4 (pass) and v3_cut_one_frame.mp4 (fail).
 * Requires ffmpeg on PATH (same approach as watermark-v3-videos.integration.test.ts).
 */
import {spawnSync} from "child_process";
import {webcrypto} from "crypto";
import {readFileSync} from "fs";
import {join} from "path";
import {TextDecoder as NodeTextDecoder, TextEncoder as NodeTextEncoder} from "util";
import {createFile} from "mp4box";
import type {ISOFile, Movie, MP4BoxBuffer, Sample} from "mp4box";

import {avccToAnnexB, concatUint8, getAvcCAnnexBPrefix} from "../mp4-annexb";
import {acceptV3Reading} from "../v3-recognition";
import {importPublicKeyFromPem} from "../watermark-verification";
import {readFrameV3, verifyV3Signature} from "../watermark-v3";
import {extractYuv420pPlanes} from "../yuv420-luma-extract";

const g = globalThis as unknown as {crypto?: Crypto; TextEncoder?: unknown; TextDecoder?: unknown};
if (!g.crypto?.subtle) Object.defineProperty(globalThis, "crypto", {value: webcrypto, configurable: true});
if (typeof g.TextEncoder === "undefined") g.TextEncoder = NodeTextEncoder;
if (typeof g.TextDecoder === "undefined") g.TextDecoder = NodeTextDecoder;

const FIXTURES = join(__dirname, "../../../docs/verification/fixtures");
const USER_ID = 25;

function parseMp4(bytes: Uint8Array): {iso: ISOFile; info: Movie} {
  const iso = createFile();
  let info: Movie | null = null;
  iso.onReady = (m) => {
    info = m;
  };
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as MP4BoxBuffer;
  buf.fileStart = 0;
  iso.appendBuffer(buf);
  iso.flush();
  if (!info) throw new Error("mp4box: moov not parsed");
  return {iso, info};
}

function decodeSampleToYuv(annexB: Uint8Array): Uint8Array {
  const r = spawnSync(
    "ffmpeg",
    ["-loglevel", "error", "-f", "h264", "-i", "pipe:0", "-frames:v", "1", "-pix_fmt", "yuv420p", "-f", "rawvideo", "pipe:1"],
    {input: annexB, maxBuffer: 64 * 1024 * 1024},
  );
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr?.toString()}`);
  return new Uint8Array(r.stdout);
}

async function checkKeyframes(file: string): Promise<{nbSamples: number; results: boolean[]}> {
  const pem = readFileSync(join(FIXTURES, "test_public_key.pem"), "utf-8");
  const key = await importPublicKeyFromPem(pem);
  const bytes = new Uint8Array(readFileSync(join(FIXTURES, file)));
  const {iso, info} = parseMp4(bytes);
  const track = info.videoTracks[0];
  const width = track.video?.width ?? track.track_width;
  const height = track.video?.height ?? track.track_height;
  const samples = (iso.getTrackById(track.id) as unknown as {samples: Sample[]}).samples;
  const nbSamples = samples.length;
  const keyframes = samples.map((s, i) => (s.is_sync ? i : -1)).filter((i) => i >= 0);
  const prefix = getAvcCAnnexBPrefix(iso, track.id);
  if (!prefix) throw new Error("missing avcC");

  const results: boolean[] = [];
  for (const index of keyframes) {
    const s = samples[index];
    const annexB = concatUint8(prefix, avccToAnnexB(bytes.subarray(s.offset, s.offset + s.size)));
    const reading = readFrameV3(extractYuv420pPlanes(decodeSampleToYuv(annexB), width, height));
    const accepted = await acceptV3Reading(reading, nbSamples, async () => key);
    const ok =
      accepted !== null &&
      accepted.creatorId === USER_ID &&
      accepted.signature !== null &&
      (await verifyV3Signature(key, accepted.signature, nbSamples, accepted.creatorId));
    results.push(ok);
  }
  return {nbSamples, results};
}

describe("Gate 2 v3 fixture videos", () => {
  it("v3_valid_1080.mp4 passes on every keyframe", async () => {
    const {nbSamples, results} = await checkKeyframes("v3_valid_1080.mp4");
    expect(nbSamples).toBe(60);
    expect(results.length).toBeGreaterThan(0);
    expect(results.every(Boolean)).toBe(true);
  }, 120000);

  it("v3_cut_one_frame.mp4 fails on every keyframe", async () => {
    const {nbSamples, results} = await checkKeyframes("v3_cut_one_frame.mp4");
    expect(nbSamples).toBe(59);
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((ok) => ok === false)).toBe(true);
  }, 120000);
});
