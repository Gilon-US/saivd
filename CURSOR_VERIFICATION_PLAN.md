# Cursor build plan – SAIVD media verification, per watermark version

**Plan version: v3** (2026-12-12)

Updates:
1. **v1** – per-version verification plan with the baseline ratchet (Stages 0–2 were completed under v1).
2. **v2** – Stage 3 legacy check is report-only (scope: V2, V3 and images); V1 is read on every 10th frame; viewer rows use the viewer's play URL.

3. **v3** – Stage 5b: a V3 keyframe that cannot be decoded is "not checked yet", never a failure (iOS Safari); new acceptance case 11.

Each future update gets the next number here.

Repos: `Code/saivd` (creator), `Code/saivd-viewer` (viewer), `Code/saivd-infra`.
Fixtures: `Code/saivd/docs/verification/fixtures/` (`expected.json`).
Production expectations: `Code/saivd/docs/verification/expected_production_results.csv` (every real video and image, measured 2026-12-11).

---

## 0. How to run this plan (read first)

1. Work stage by stage, in order. Each stage ends with a **Gate**. Run every command in the Gate.
2. **All gate checks pass → commit the stage and continue without asking.**
3. **Any check fails, or a STOP condition is hit → stop.** Do not try another approach, skip, or weaken a test. Write a STOP REPORT (§9) to `docs/verification/STOP_REPORT.md` in the repo where it happened, and end the run.
4. Stages marked **HUMAN GATE** always stop and wait for the owner's "go".
5. Never change a test's expected value to make it pass.

### Principle (decided 2026-12-11)

**Each watermark version is verified only by what that version carries.** An earlier version is never expected to have a later version's properties.

| Version | How to recognise it | What it carries | Verified when |
|---|---|---|---|
| v3 video | Fix B rule (Stage 2) | creator ID (U/V block and Y) + RSA signature over `saivd-v3:{frame_count}:{user_id}` | the v3 signature verifies on the bootstrap frame and on every keyframe the queue checks (today's v3 logic, with Fix B) |
| v2 video | not v3; the Y payload reads with the current decoder | creator ID in Y only (its RSA signature is never present in the frame) | **v2 rule** (below) |
| legacy video (processed before 2026-03-20) | not v3 or v2; reads with the legacy decoder (Stage 3) | creator ID in an older Y layout | the legacy decoder reads the owner's ID by the same majority rule |
| image | image route | creator ID + RSA signature in the B channel | the image signature verifies (with Fix A) |

**v2 rule (measured 2026-12-12).** The v2 ID read is noisy per frame: genuine videos misread single keyframes (owner 8 read as `10008`, `100008`, `9`; unreadable `None`). Today's viewer stops at the first such keyframe, which blocks 32 of 54 genuine V2-era creator videos part-way through playback. The rule therefore judges the running majority, never a single frame:
- Count only reads that are an existing creator account ("valid reads"); `None` and IDs that are no account are ignored.
- While playing: after at least 10 valid reads, block (`modified_copy`) if the leading creator has less than 60% of the valid reads.
- At the end of the checked keyframes: verified if the leading creator has at least 3 valid reads and at least 60% of them.
- Measured on all 74 genuine V2 videos (creator and viewer, every keyframe): the leading creator is always the owner in the database; lowest running share 71.4% (after 10 valid reads), lowest whole-video share 93.8%.
Never use the v2 RSA check (`decodeAndVerifyFrameFromLuma`) for any decision: it can never pass.

**Results.** Binary. Verified → shown/played. Not verified → blocked, reason on screen:
- `modified_copy` – a valid existing creator ID reads but the version's check fails (v3 or image signature fails; v2/legacy frames read a different existing creator). Show "Modified copy – changed since it was published by {creator}".
- `not_authentic` – no existing creator ID reads (includes IDs that are no account).
- `service_unavailable` – the creator's public key cannot be fetched. Never shown as Verified.

Same rules in every application, both apps, all layouts (public link, embed, dashboard, viewer library). No owner fallback, no silent pass.

### Hard STOP conditions

- Any change would be needed in `saivd-backend/` (reading its code is allowed, changing it is not).
- Any step needs production outside a HUMAN GATE.
- A file, function or route named here does not exist or differs materially.
- A secret would be written to a file, log or commit.
- A watermark test or a fixture hash fails at Stage 0, or `v3-real/test_public_key.pem` cannot be restored (Stage 0).
- At any later gate, a failure that is not listed in `docs/verification/BASELINE_FAILURES.json` (§0a).

### 0a. Baseline ratchet (applies to every gate)

`origin/main` already fails parts of the full lint, type check and test runs, in suites unrelated to watermarking (auth, upload, UI mocks; generated WASM glue). This plan does not fix them. Instead:

- `docs/verification/BASELINE_FAILURES.json` (written in Stage 0) lists every failure on clean `origin/main`, per app: lint as `{file, rule}`, type check as `{file, line, code}`, tests as `{file, test name}`.
- **Every gate (Stages 1–5) requires all three:**
  1. The full commands run (creator `npm run lint`, `npm run typecheck`, `npm test`; viewer `npm run lint`, `npx tsc --noEmit`, `npm test`) and produce **no failure that is not in `BASELINE_FAILURES.json`**. Compare by the keys above, not by counts. A new failure anywhere, also in an unrelated file, is a STOP.
  2. Every test the stage adds or touches passes.
  3. The **watermark suite** passes in full in both apps: every test file whose name contains `watermark-v3`, `watermark-verification`, `image-watermark-verification`, `useWatermarkVerification`, `useImageWatermarkVerification`, `media-verification-core` or `watermark-legacy`, plus `watermark-v3-real-frames`.
- The list only shrinks: if a baseline failure stops failing, delete it from the file in that stage's commit; it may not return.
- Wherever a gate below says "full lint, type check, tests pass", read it as rule 1–3 above.

---

## Stage 0 – Preflight

1. `git fetch origin` in `saivd` and `saivd-viewer`. Local `main` has uncommitted work: do not stash, reset or commit it. Create worktrees:
   - `git -C Code/saivd worktree add ../saivd-wt-verification -b feat/per-version-verification origin/main`
   - `git -C Code/saivd-viewer worktree add ../saivd-viewer-wt-verification -b feat/per-version-verification origin/main`
   Copy `docs/verification/` and this file into both worktrees. Work only in the worktrees.
2. `npm ci` in both.
3. Confirm these exist (STOP if not): creator `src/hooks/useWatermarkVerification.ts`, `src/components/video/VideoPlayer.tsx`, `src/lib/watermark-v3.ts`, `src/lib/watermark-verification.ts`, `src/lib/image-watermark-verification.ts`, `src/hooks/useImageWatermarkVerification.ts`, `src/app/v/[id]/_view.tsx`, `src/app/i/[id]/page.tsx`, `src/app/embed/i/[id]/page.tsx`, `src/components/public/PublicImageView.tsx`, `src/components/image/ImageGrid.tsx`; viewer `src/hooks/useWatermarkVerification.ts`, `src/components/video/VideoPlayer.tsx`, `src/lib/watermark-v3.ts`, `src/components/image/PublicImageView.tsx`, `src/components/image/ImageLightbox.tsx`; backend (read-only) `saivd-backend/OLD/watermark_video/watermark_call_function.py`.
4. `src/lib/watermark-v3.ts` is byte-identical in both worktrees (`shasum -a 256`). STOP if not.

5. Restore `v3-real/test_public_key.pem` (the input of `watermark-v3-real-frames`) from git history (`git log --all --diff-filter=D -- '**/v3-real/test_public_key.pem'`, then `git show <commit>^:<path>`). It is a watermark test input, so it is in scope. If it is not in history → STOP and ask Ido for it. Do not generate a new key: the real-frame fixtures were signed with the original one.

Gate 0:
- Run the full commands in both apps on clean `origin/main` (plus only the restored key). Write every failure to `docs/verification/BASELINE_FAILURES.json` (format in §0a) and the raw output to `docs/verification/BASELINE.md`. These failures do not stop the run.
- **Must pass, else STOP:** the whole watermark suite (§0a rule 3) in both apps, including `watermark-v3-real-frames`; each fixture's SHA-256 equals `expected.json`.
- Commit `chore: verification baseline` (baseline files and the restored key only).

---

## Stage 1 – Shared decision module (both apps)

1. Create `src/lib/media-verification-core.ts` (creator), pure functions, no I/O; copy it byte-identical to the viewer.
2. API:
   ```ts
   type Reading =
     | {version: "v3"; creatorId: number | null; signatureOk: boolean[]}      // one entry per checked frame
     | {version: "v2" | "legacy"; ids: (number | null)[]}                     // one entry per checked frame
     | {version: "image"; creatorId: number | null; signatureOk: boolean}
     | {version: "none"};
   type Context = {existingCreatorIds: (id: number) => boolean; keyAvailable: boolean};
   type Verdict = {verified: boolean; reason: "verified" | "modified_copy" | "not_authentic" | "service_unavailable"; creatorNumericId: number | null};
   export function decide(reading: Reading, ctx: Context): Verdict;
   export function v2Running(ids: (number | null)[], exists: (id: number) => boolean): {leader: number | null; share: number; validReads: number; block: boolean}; // the v2 rule, called after every keyframe
   ```
3. Rules exactly as in §0. `keyAvailable=false` with a v3 or image reading → `service_unavailable`. v2/legacy need no key.
4. Tests `src/lib/__tests__/media-verification-core.test.ts` (same file in both apps), one per rule, plus these real readings from `expected_production_results.csv`:
   - `[8,8,8,8,8,null,10008,8]` (`2126549f`) → verified, creator 8.
   - `[23,1000023,23,23,23,23,23,23]` (`8cfc3e19`) → verified, creator 23.
   - Real sequence `[8,8,8,8,8,8,8,8,8,10008,null,10008,8,10008,10008,8,8,null,8,null,…]` (`26ea8682`, first 43 reads in `docs/verification/v2_sequences.json`) → never blocks, verified for 8.
   - 10 valid reads of which 5 are 8 and 5 are 9 → block (`modified_copy`).
   - `[null,null,null,null]` → `not_authentic`. `[3300,3300,3300]` with 3300 not an account → `not_authentic`.
5. Parity test in both apps: hash `media-verification-core.ts` and `watermark-v3.ts` against `docs/verification/parity.json` (write it in this stage).

Gate 1: new tests pass in both apps; full lint, type check, tests pass in both apps; both copies identical.

---

## Stage 2 – Fix A and Fix B (both apps)

**Fix A – images under 356 px high.** `verifyImageRegions` in `src/lib/image-watermark-verification.ts` (the creator and the viewer have different copies of this file; fix both) builds a 100-character message but the backend signs `rightSide[:100]`, which has only `H − 256` rows when H < 356. Change the loop bound to `Math.min(SIGNED_MESSAGE_LENGTH, rightSide.length)`. Same in the viewer if it has a copy. Today this blocks 11 genuine production images (all 280 px high); with the fix all 11 verify with their real key.

**Fix B – v3 recognised even when its U/V ID block does not read.** A frame is v3 if `userIdUv` is valid, **or** if `signature` is non-null and `verifyV3Signature(key, signature, frameCount, userIdY)` is true; the creator ID is `userIdUv ?? userIdY`. Apply wherever the format is decided (bootstrap and keyframe queue). `watermark-v3.ts` stays unchanged. Measured: 2 of 124 production videos re-watermarked as v3 need this (960×528, 1152×634).

Gate 2:
- `image_small_390x280.png` + `test_public_key.pem` → pass (add a test that it failed before the fix); `image_valid.png` → pass; 390×280 with one blue value changed → fail.
- Reading `{userIdUv:null, userIdY:25, signature valid for frameCount 60}` → v3 verified; same with frameCount 59 → fail; `v3_valid_1080.mp4` → pass; `v3_cut_one_frame.mp4` → fail.
- Full lint, type check, tests pass in both apps.

---

## Stage 3 – Legacy decoder (videos processed before 2026-03-20)

1. Read (do not change) `saivd-backend/OLD/watermark_video/watermark_call_function.py` and the backend git history before `af6c1b6` to find how the user ID was laid out in Y before the current `use_patches_2` layout. Measured symptom: owner 3 reads as 33 / 300 / 3300 / 3000000, owner 6 as 66 / 6000000, owner 9 as 9000000 with today's decoder.
2. If the layout cannot be determined from the code → **STOP** and ask Ido for the format and the exact cut-over date.
3. Implement `decodeLegacyUserIdFromLuma` in `src/lib/watermark-legacy.ts` (creator; copy byte-identical to the viewer; add to `parity.json`). Try it only when v3 and v2 give no existing account.

Scope note (owner, 2026-12-12): media from before 2026-03-20 includes development cases and may be inconsistent. **The plan must guarantee V2, V3 and images; legacy is best effort.**

Hints for the decoder and the live check:
- V1 marks every 10th frame (0, 10, 20, …), not keyframes. Read those frames (e.g. ffmpeg `select=not(mod(n\,10))`), first 8.
- Viewer rows are viewer IDs: fetch them from `https://viewer.saivd.io/api/public/videos/{id}/play?variant=watermarked`; creator rows from `https://creator.saivd.io/...`.

Gate 3:
- Unit tests for `watermark-legacy.ts` pass; §0a rules 1–3 hold.
- The live check over the 24 legacy rows of `expected_production_results.csv` runs and writes `docs/verification/legacy-check.csv` (per row: IDs read, verdict). **It is reported, not asserted**: a row that does not verify is not a STOP.
- In `decide`, a legacy reading that does not verify gives Not verified (`not_authentic` if no existing creator reads), the same as any other unverified file.

---

## Stage 4 – Creator players and views

1. Video (`useWatermarkVerification.ts`, `VideoPlayer.tsx`, `src/app/v/[id]/_view.tsx`, `src/app/embed/[id]`): build a `Reading` from today's readers (v3 with Fix B, v2, legacy) and take the verdict from `decide`.
   - Remove the v2 frame-0 RSA enforcement: `if (!result.verified && result.numericUserId !== null)` must no longer decide anything.
   - The v2 keyframe queue feeds every read to `v2Running` and blocks only when it says so; it no longer fails on the first unreadable or misread keyframe, nor on the one-skip allowance.
   - Remove `ownerFallbackUserId` and the owner fallback paths; `isPlaybackBlocked = !verdict.verified` for every layout, dashboard included.
2. Images (`useImageWatermarkVerification.ts`, `PublicImageView.tsx`, `ImageGrid.tsx`, `src/app/i/[id]`, `src/app/embed/i/[id]`, `artists/.../DashboardImageViewer.tsx`): image signature with Fix A → `decide`.
3. One shared blocked screen with the reason text. Replace "This video is not authentic, viewing not allowed" everywhere.
4. The list of existing creator IDs comes from the creator API (one lookup per numeric ID, cached).

Gate 4:
- Hook/component tests per verdict on public link, embed and dashboard (video and image).
- No code path calls `decodeAndVerifyFrameFromLuma` for a decision; `grep -rn ownerFallbackUserId src` → nothing.
- Full lint, type check, tests, `npm run build` pass.

---

## Stage 5 – Viewer players and views

1. Same as Stage 4 in the viewer: `useWatermarkVerification.ts`, `VideoPlayer.tsx`, `src/app/v/[id]`, `src/app/embed/[id]`, `src/app/i/[id]`, `src/app/embed/i/[id]`, `PublicImageView.tsx`, `ImageLightbox.tsx`, library grids. Existing creator IDs from the creator API.
2. Remove `bootstrapRsa` as an input to any decision.

Gate 5: tests per verdict; parity test passes; full lint, `npx tsc --noEmit`, tests, `npm run build` pass.

---

## Stage 5b – V3 decode failures are not failures (both apps)

Reason: on slow devices (iOS Safari) the WASM decoder can time out or fail on a keyframe. That says nothing about authenticity. Today the V3 queue allows one such error and blocks on the second, which can stop a genuine V3 video.

Steps (creator and viewer, `useWatermarkVerification.ts` and the V3 queue):
1. A decode error or timeout (`frame_decode_failed`, decode timeout, WASM session error) is not a check result. Put the keyframe back in the queue and retry it with backoff (1 s, 2 s, 4 s); reset the WASM session after 2 consecutive errors. Remove the one-skip allowance (`inconclusiveGraceUsedRef`) from the V3 path.
2. Only these block a V3 video: a signature that fails on a decoded frame (`modified_copy`), a creator ID that changes (`modified_copy`), the creator's public key unavailable (`service_unavailable`).
3. If no keyframe could be checked for 30 seconds of playback, pause and show "Checking…" (not a failure) while retrying; resume when a keyframe verifies. The overdue-keyframe timer (`overdueMs`) likewise pauses and never fails the video. Apply the same to V2/legacy: an overdue or undecodable keyframe pauses, never fails.
4. "Checking…" is a pause state, not a verdict; it never shows "Not authentic" or "Modified copy".

Gate 5b:
- Unit tests in both apps: (a) V3 video with 3 undecodable keyframes followed by valid ones → Verified; (b) a decoded keyframe with a bad signature → blocked, `modified_copy`; (c) decode errors for 30 s of playback → paused with "Checking…", then resumes and verifies when frames decode; (d) an overdue keyframe pauses and never fails.
- §0a rules 1–3 hold in both apps; `npm run build` passes in both.

---

## Stage 6 – Staging – **HUMAN GATE**

Owner/Ido, on staging:
1. Deploy both branches.
2. Set `WATERMARK_FORMAT_VERSION=3` on the staging ECS manager (approved by Ido; no backend code change). New videos of 854×480 or larger come out as v3.
3. Run a script over every row of `expected_production_results.csv` (staging pointed at production media read-only, or a copy): each row whose `expected` starts with "Verified" must verify in the creator link, the viewer link and the dashboard. Rows marked "not asserted (test file)" are reported, not asserted.
4. Acceptance matrix on Chrome, desktop Safari, iOS Safari:

| # | Case | Expected |
|---|---|---|
| 1 | New v3 video | Verified |
| 2 | v3 video with one frame cut | Modified copy |
| 3 | Existing v2 video (e.g. `e4a0de7e`, `1ff07bdb`) | Verified |
| 4 | Existing v2 video with occasional misread keyframes (`2126549f`, `8cfc3e19`) | Verified |
| 5 | Legacy video (before 2026-03-20) | Reported, not asserted |
| 6 | Image 280 px high (`857f2f6f`) | Verified |
| 7 | Image with one byte changed | Modified copy |
| 8 | Video or image with no SAIVD watermark | Not authentic |
| 9 | Creator public key endpoint down | Verification service unavailable |
| 10 | Transfer claimed into the viewer; `.saivd` opened in the viewer | Verified |
| 11 | V3 video longer than 5 minutes on iPhone Safari, played to the end | Verified, no false stop (a "Checking…" pause is allowed) |

Any mismatch → STOP REPORT with case, application and browser.

## Stage 7 – Production – **HUMAN GATE**

Only after Stage 6 passes and the owner says go: deploy both apps; set `WATERMARK_FORMAT_VERSION=3` on the production manager and record it in `saivd-infra/terraform` (rollback: 2); spot-check cases 3, 4, 6 and 8 on production. Rollback of the apps: redeploy the previous release.

---

## 8. What v2 and legacy cannot do

They carry no signature, so they cannot detect changes to the picture. Measured on 2026-12-11: 14 of the 36 tamper-test files in the viewer still read a single existing creator and will show as Verified. This is the property of those versions, not a defect of this plan. v3 (Stage 6 onward) detects cut or added frames.

## 9. STOP REPORT format

```
# STOP REPORT
Stage / step:
Repo + branch + last commit:
What was being done:
Command run:
Exact output (last 50 lines):
Expected:
Diagnosis (what is wrong and why, with file:line):
Proposed fix (do not apply):
Does the fix touch saivd-backend or production? yes/no
Files changed since the last passing gate:
```

## 10. Not in scope

- Any change in `saivd-backend`.
- Hash registry, release gate, re-watermarking existing media (dropped before v1).
- Changing `watermark-v3.ts` (called as it is). `image-watermark-verification.ts` changes only by Fix A.
