/**
 * Stage 6 CSV sweep helper.
 *
 * Full authenticity checks are client-side (WASM). This script:
 *  1. Filters expected_production_results.csv
 *  2. Builds creator/viewer public URLs for each asserted row
 *  3. HTTP-checks that play/metadata endpoints respond
 *  4. Writes docs/verification/stage6-csv-sweep.csv for the human matrix
 *
 * Usage:
 *   CREATOR_BASE=https://<creator-preview> \
 *   VIEWER_BASE=https://<viewer-preview> \
 *   npx tsx docs/verification/stage6-csv-sweep.mjs
 *
 * Defaults CREATOR_BASE/VIEWER_BASE to production hosts for URL shape only
 * when unset (HTTP checks still run against those hosts — override for staging).
 */
import {readFileSync, writeFileSync} from "fs";
import {dirname, join} from "path";
import {fileURLToPath} from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CSV_IN = join(__dirname, "expected_production_results.csv");
const CSV_OUT = join(__dirname, "stage6-csv-sweep.csv");

const CREATOR_BASE = (process.env.CREATOR_BASE || "https://creator.saivd.io").replace(/\/$/, "");
const VIEWER_BASE = (process.env.VIEWER_BASE || "https://viewer.saivd.io").replace(/\/$/, "");

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const header = lines.shift().split(",");
  return lines.map((line) => {
    // simple CSV (no nested commas in measured fields we care about)
    const cols = [];
    let cur = "";
    let q = false;
    for (const ch of line) {
      if (ch === '"') {
        q = !q;
        continue;
      }
      if (ch === "," && !q) {
        cols.push(cur);
        cur = "";
        continue;
      }
      cur += ch;
    }
    cols.push(cur);
    const row = {};
    header.forEach((h, i) => {
      row[h.trim()] = (cols[i] ?? "").trim();
    });
    return row;
  });
}

function publicVideoUrl(app, id) {
  if (app === "viewer") return `${VIEWER_BASE}/v/${id}`;
  return `${CREATOR_BASE}/v/${id}`;
}

function publicImageUrl(app, id) {
  if (app === "viewer") return `${VIEWER_BASE}/i/${id}`;
  return `${CREATOR_BASE}/i/${id}`;
}

function playApi(app, id, kind) {
  if (kind === "image") {
    if (app === "viewer") return `${VIEWER_BASE}/api/public/images/${id}`;
    return `${CREATOR_BASE}/api/public/images/${id}`;
  }
  if (app === "viewer") return `${VIEWER_BASE}/api/public/videos/${id}/play?variant=watermarked`;
  return `${CREATOR_BASE}/api/public/videos/${id}/play`;
}

async function headOk(url) {
  try {
    const res = await fetch(url, {method: "GET", redirect: "follow"});
    return {ok: res.ok, status: res.status};
  } catch (e) {
    return {ok: false, status: 0, error: e instanceof Error ? e.message : String(e)};
  }
}

const rows = parseCsv(readFileSync(CSV_IN, "utf8"));
const out = [];
let asserted = 0;
let reported = 0;

for (const row of rows) {
  const expected = row.expected || row.Expected || "";
  const app = (row.app || "").toLowerCase();
  const kind = (row.type || row.kind || "video").toLowerCase();
  const id = row.id || row.media_id || "";
  const name = row.filename || row.name || "";

  if (!id) continue;

  const notAsserted = /not asserted/i.test(expected);
  const mustVerify = /^Verified/i.test(expected);

  if (notAsserted) {
    reported += 1;
    out.push({
      app,
      kind,
      id,
      name,
      expected,
      mode: "report_only",
      page_url: kind === "image" ? publicImageUrl(app, id) : publicVideoUrl(app, id),
      play_api: playApi(app, id, kind),
      http_ok: "",
      http_status: "",
      http_error: "",
      human_creator_link: "",
      human_viewer_link: "",
      human_dashboard: "",
    });
    continue;
  }

  if (!mustVerify) continue;
  asserted += 1;

  const page = kind === "image" ? publicImageUrl(app, id) : publicVideoUrl(app, id);
  const api = playApi(app, id, kind);
  const probe = await headOk(api);

  out.push({
    app,
    kind,
    id,
    name,
    expected,
    mode: "assert_verified",
    page_url: page,
    play_api: api,
    http_ok: String(probe.ok),
    http_status: String(probe.status),
    http_error: probe.error || "",
    human_creator_link: "pending",
    human_viewer_link: "pending",
    human_dashboard: "pending",
  });
  console.log(
    probe.ok ? "API_OK" : "API_FAIL",
    app,
    kind,
    id.slice(0, 8),
    name.slice(0, 40),
    probe.status,
    probe.error || ""
  );
}

const header = [
  "app",
  "kind",
  "id",
  "name",
  "expected",
  "mode",
  "page_url",
  "play_api",
  "http_ok",
  "http_status",
  "http_error",
  "human_creator_link",
  "human_viewer_link",
  "human_dashboard",
];
const lines = [header.join(",")].concat(
  out.map((r) => header.map((k) => `"${String(r[k]).replaceAll('"', '""')}"`).join(","))
);
writeFileSync(CSV_OUT, lines.join("\n") + "\n");
console.log(
  "wrote",
  CSV_OUT,
  "assert_verified",
  asserted,
  "report_only",
  reported,
  "CREATOR_BASE",
  CREATOR_BASE,
  "VIEWER_BASE",
  VIEWER_BASE
);
console.log("Fill human_* columns after browser checks on staging deploy previews.");
