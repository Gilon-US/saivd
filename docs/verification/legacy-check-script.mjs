/**
 * Gate 3 (plan v2): report-only live check of legacy CSV rows.
 * V1 embeds every 10th frame (0,10,20,…). Viewer: viewer.saivd.io; creator: creator.saivd.io.
 *
 *   npx tsx docs/verification/legacy-check-script.mjs
 */
import {spawnSync} from "child_process";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  rmSync,
  createWriteStream,
  statSync,
} from "fs";
import {join, dirname} from "path";
import {fileURLToPath} from "url";
import {tmpdir} from "os";
import {pipeline} from "stream/promises";
import {Readable} from "stream";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "../..");
const {decodeLegacyUserIdFromLuma} = await import(join(ROOT, "src/lib/watermark-legacy.ts"));
const {decide} = await import(join(ROOT, "src/lib/media-verification-core.ts"));

const rows = JSON.parse(readFileSync(join(__dirname, "_legacy_rows.json"), "utf-8"));
const OUT = join(__dirname, "legacy-check.csv");
const CACHE = join(__dirname, "_legacy_media_cache");
mkdirSync(CACHE, {recursive: true});

function playUrl(app, id) {
  if (app === "viewer") {
    return `https://viewer.saivd.io/api/public/videos/${id}/play?variant=watermarked`;
  }
  return `https://creator.saivd.io/api/public/videos/${id}/play`;
}

function usableMp4(path) {
  try {
    const st = statSync(path);
    return st.isFile() && st.size > 1024;
  } catch {
    return false;
  }
}

async function downloadTo(url, dest) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`media ${res.status} ${url}`);
  if (!res.body) throw new Error("no body");
  const tmp = `${dest}.part`;
  try {
    await pipeline(Readable.fromWeb(res.body), createWriteStream(tmp));
    const st = statSync(tmp);
    if (st.size < 1024) throw new Error(`download too small (${st.size})`);
    rmSync(dest, {force: true});
    // rename
    const {renameSync} = await import("fs");
    renameSync(tmp, dest);
  } catch (e) {
    try {
      rmSync(tmp, {force: true});
    } catch {
      /* ignore */
    }
    throw e;
  }
}

async function getPath(app, id) {
  const preferred = join(CACHE, `${app}-${id}.mp4`);
  const uuidNamed = join(CACHE, `${id}.mp4`);
  if (usableMp4(preferred)) return preferred;
  if (usableMp4(uuidNamed)) return uuidNamed;

  const url = playUrl(app, id);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`play ${res.status} ${url}`);
  const json = await res.json();
  const playbackUrl = json?.data?.playbackUrl;
  if (!playbackUrl) throw new Error("no playbackUrl");
  console.log("GET", app, id.slice(0, 8), playbackUrl.slice(0, 70));
  await downloadTo(playbackUrl, preferred);
  return preferred;
}

/** First 8 of frames 0,10,20,… as Y planes (gray rawvideo). */
function first8EveryTenthIds(mp4Path) {
  const outDir = join(tmpdir(), `saivd-legacy-${process.pid}-${Math.random().toString(16).slice(2)}`);
  mkdirSync(outDir, {recursive: true});
  try {
    const probe = spawnSync(
      "ffprobe",
      ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", mp4Path],
      {encoding: "utf8"},
    );
    if (probe.status !== 0) throw new Error(`ffprobe: ${probe.stderr}`);
    const [width, height] = probe.stdout.trim().split("x").map(Number);
    if (!width || !height) throw new Error(`bad size ${probe.stdout}`);

    const rawPath = join(outDir, "frames.raw");
    const r = spawnSync(
      "ffmpeg",
      [
        "-loglevel",
        "error",
        "-i",
        mp4Path,
        "-vf",
        "select=not(mod(n\\,10))",
        "-vsync",
        "vfr",
        "-frames:v",
        "8",
        "-pix_fmt",
        "gray",
        "-f",
        "rawvideo",
        rawPath,
      ],
      {encoding: "utf8", timeout: 120_000},
    );
    if (r.status !== 0) throw new Error(`ffmpeg extract: ${r.stderr || r.error}`);

    const ySize = width * height;
    const buf = readFileSync(rawPath);
    const ids = [];
    const n = Math.min(8, Math.floor(buf.length / ySize));
    for (let i = 0; i < n; i++) {
      const slice = buf.subarray(i * ySize, (i + 1) * ySize);
      ids.push(decodeLegacyUserIdFromLuma(slice, width, height));
    }
    while (ids.length < 8) ids.push(null);
    return ids;
  } finally {
    try {
      rmSync(outDir, {recursive: true, force: true});
    } catch {
      /* ignore */
    }
  }
}

const results = [];
let reportedFail = 0;
for (const row of rows) {
  const entry = {
    app: row.app,
    id: row.id,
    owner_numeric_id: row.owner_numeric_id || "",
    legacy_ids: "",
    v2_rule_ok: "false",
    owner_match: "",
    error: "",
  };
  try {
    const path = await getPath(row.app, row.id);
    const ids = first8EveryTenthIds(path);
    entry.legacy_ids = ids.map((x) => (x === null ? "None" : String(x))).join(" ");
    const owner = row.owner_numeric_id ? Number(row.owner_numeric_id) : null;
    const exists = (id) => (owner != null ? id === owner : Number.isFinite(id) && id > 0);
    const verdict = decide(
      {version: "legacy", ids},
      {existingCreatorIds: exists, keyAvailable: false},
    );
    entry.v2_rule_ok = String(verdict.verified);
    entry.owner_match = owner != null ? String(verdict.creatorNumericId === owner) : "n/a";
    if (!verdict.verified) {
      reportedFail += 1;
      console.log("REPORT", row.app, row.id.slice(0, 8), entry.legacy_ids, verdict.reason);
    } else {
      console.log("OK", row.app, row.id.slice(0, 8), entry.legacy_ids);
    }
  } catch (e) {
    entry.error = e instanceof Error ? e.message : String(e);
    reportedFail += 1;
    console.log("REPORT_ERR", row.app, row.id.slice(0, 8), entry.error);
  }
  results.push(entry);
}

const header = ["app", "id", "owner_numeric_id", "legacy_ids", "v2_rule_ok", "owner_match", "error"];
const lines = [header.join(",")].concat(
  results.map((r) => header.map((k) => `"${String(r[k]).replaceAll('"', '""')}"`).join(",")),
);
writeFileSync(OUT, lines.join("\n") + "\n");
console.log("wrote", OUT, "reported_non_verified", reportedFail, "of", results.length, "(not a STOP under plan v2)");
process.exit(0);
