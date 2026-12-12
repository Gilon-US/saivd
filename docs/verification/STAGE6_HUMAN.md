# Stage 6 – Staging HUMAN GATE

Agent-completed so far:
- Branches pushed: `feat/per-version-verification`
- PRs: creator https://github.com/Gilon-US/saivd/pull/44 — viewer https://github.com/Gilon-US/saivd-viewer/pull/8
- Gate 5b already green locally

## You / Ido must do

### 1. Deploy both PRs to staging
- Prefer Netlify **Deploy Preview** URLs from the two PRs (or merge to a staging branch if that is your process).
- Confirm both previews boot and can sign in / play media.

### 2. Flip V3 encode on staging manager (Ido approval required)
On the **staging** ECS watermark **manager** task definition, set:

```text
WATERMARK_FORMAT_VERSION=3
```

No backend code change. Rollback: set to `2` (or remove).

After flip: new videos **≥ 854×480** should watermark as **v3**. Smaller frames fall back to v2.

Local manager currently has this **unset** → still v2.

### 3. CSV sweep
Once staging app URLs are known, run:

```bash
# from creator worktree
CREATOR_BASE=https://<creator-staging> \
VIEWER_BASE=https://<viewer-staging> \
npx tsx docs/verification/stage6-csv-sweep.mjs
```

Every row whose `expected` starts with `Verified` must verify on creator public link, viewer public link, and (where applicable) dashboard. Rows marked `not asserted (test file)` are reported only.

### 4. Acceptance matrix (Chrome, desktop Safari, iOS Safari)

| # | Case | Expected |
|---|---|---|
| 1 | New v3 video | Verified |
| 2 | v3 with one frame cut | Modified copy |
| 3 | Existing v2 (`e4a0de7e`, `1ff07bdb`) | Verified |
| 4 | v2 with misreads (`2126549f`, `8cfc3e19`) | Verified |
| 5 | Legacy (before 2026-03-20) | Reported, not asserted |
| 6 | Image 280 px (`857f2f6f`) | Verified |
| 7 | Image one byte changed | Modified copy |
| 8 | No SAIVD watermark | Not authentic |
| 9 | Public key endpoint down | Verification service unavailable |
| 10 | Transfer claimed into viewer; `.saivd` in viewer | Verified |
| 11 | V3 >5 min on **iPhone Safari**, play to end | Verified; Checking… pause OK |

Any mismatch → STOP REPORT (case, app, browser).

## Agent cannot do without you
- Ido approval + AWS credentials for staging ECS (`elon-gilon` has no ECS clusters visible from this machine).
- Physical **iOS Safari** case 11.
- Confirming which Netlify site is “staging” vs production if previews are insufficient.
