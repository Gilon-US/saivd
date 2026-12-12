# Gate 0 – BASELINE (rev 6 ratchet)

Date: 2026-12-12  
Plan: `CURSOR_VERIFICATION_PLAN.md` rev 6  
Creator: `Code/saivd-wt-verification` `feat/per-version-verification` @ `2077fa5`  
Viewer: `Code/saivd-viewer-wt-verification` `feat/per-version-verification` @ `67bce35`

## Preflight

- Required paths: present (creator, viewer, backend OLD watermark file)
- `watermark-v3.ts` SHA-256 identical: `149729240a3364144ae4e0ac5611cff9699929ad137307b2b037ce38b47fd77c`
- `npm ci`: OK both apps
- Restored `src/lib/__tests__/fixtures/v3-real/test_public_key.pem` from **saivd-backend** git `ab77bd0:tests/fixtures/v3_viewer/test_public_key.pem` (not present in creator/viewer history; verified RSA-SHA256 against v3-real `signed_message` / `signature_hex`)
- PEM SHA-256: `c47da32fb3f55d1b19f677be68e7d4e0bb24e6350a2743045a870b5e3ab4f1b7`

## Must-pass (PASS)

### Fixture SHA-256 vs `fixtures/expected.json`
All 6 hashed assets match.

### Watermark suite (both apps)
Pattern: `watermark-v3|watermark-verification|image-watermark-verification|useWatermarkVerification|useImageWatermarkVerification|media-verification-core|watermark-legacy`

| App | Result |
|---|---|
| Creator | 6 passed, 1 skipped, 86 tests passed (`watermark-v3-real-frames` PASS) |
| Viewer | 6 passed, 1 skipped, 86 tests passed (`watermark-v3-real-frames` PASS) |

Skipped suite is the integration/video suite outside the pattern match set as reported by Jest (1 skipped of 7 matched files).

## Full-command catalog (do not stop Gate 0)

Raw logs: `_gate0_creator.log`, `_gate0_viewer.log`, `_gate0_*_watermark.log`  
Machine-readable failures: `BASELINE_FAILURES.json`

| App | lint exit | typecheck exit | test exit | catalog counts |
|---|---|---|---|---|
| Creator | 1 | 1 | 1 | lint 1 rule, typecheck 38, tests (see JSON) |
| Viewer | 1 | 1 | 1 | lint 1 rule, typecheck 15, tests (see JSON) |

Primary lint failure both apps: `public/ffmpeg/ffmpeg-core.js` / `@typescript-eslint/no-this-alias`.

## Gate 0 result (rev 6)

**PASS** — watermark suite green; fixtures green; baseline failures recorded for ratchet. Prior rev-5 STOP superseded.
