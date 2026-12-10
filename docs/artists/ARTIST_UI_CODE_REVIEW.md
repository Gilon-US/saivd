# SAIVD Artists — UI Code Review: What to Duplicate, Where to Branch

Scope: `Code/saivd`, branch `feature/artists-role-ui` (roles `artist`, `artist_admin` in place). Review of all UI under `src/app`, `src/components`, `src/hooks`, `src/contexts`.

Principle: the artist UI may duplicate **presentation** (layout, page composition, markup, styling). It must never duplicate **logic** (data fetching, upload, watermark, verification, encrypted/blurred download, delete, polling, profile saving). Both UIs call the same hooks, `lib/` modules and `/api/*` routes.

---

## 1. Where the logic lives today

| Layer | Location | Status for artists |
|---|---|---|
| Server logic (upload, normalize, watermark, `.saivd` envelope / blurred encrypted copy, delete, profile, transfers) | `src/app/api/**`, `src/lib/**` | Shared as-is. No change. |
| Data hooks | `useVideos`, `useImages`, `useVideoUpload`, `useImageUpload`, `useWatermarkVerification`, `useImageWatermarkVerification`, `useFrameAnalysis`, `usePresentationQr`, `usePublicQrOverlayPosition`, `useImageDisplayPreferences`, `useToast` | Shared as-is. |
| Contexts | `AuthContext`, `ProfileContext` (exposes `profile.role`) | Shared as-is. |
| Self-contained logic components | `VideoPlayer` (playback + in-browser verification), `MediaUploader`, `VideoUploader`, `ImageUploader`, `FileUploader`, `UploadModal`, `ShareTransferDialog`, `MediaShareDropdown`, `PresentationQrFlipButton`, `QrOverlayPositionPicker`, delete dialogs, `VideoProcessingStatus`, `WatermarkStartNotification` | Import as-is. Never copy. |
| **Components that mix logic and presentation** | `VideoGrid.tsx` (982 lines), `ImageGrid.tsx` (643), `ProfileEditorForm.tsx` (612) | **Must be split before the artist UI restyles them** (section 3). |

### Logic embedded in the mixed components

**`src/components/video/VideoGrid.tsx`**

- `fetch /api/videos/[id]/play?variant=upload|original|watermarked` — playback URL (≈ lines 130, 166)
- `handleCreateWatermark` → `POST /api/videos/[id]/watermark` (≈ 348)
- Watermark status polling `GET /api/videos/watermark/status` + job-to-video matching (≈ 415–590)
- `handleDownloadEnvelope` → `GET /api/videos/[id]/envelope` — blurred encrypted `.saivd` download (≈ 309)
- `handleDeleteConfirm` → `DELETE /api/videos/[id]` (≈ 611)
- `handleDeleteWatermarkedConfirm` → `DELETE /api/videos/[id]/watermarked` (≈ 259)
- `handleVerificationComplete` (≈ 119)

**`src/components/image/ImageGrid.tsx`**

- `downloadBlob` helper (≈ 28)
- `ImagePairCard.handleCreateWatermark` → `POST /api/images/[id]/watermark` (≈ 172)
- `ImagePairCard.handleDownloadEnvelope` → `GET /api/images/[id]/envelope` (≈ 208)
- `ImagePairCard.handleDelete` (≈ 239)
- `handleDeleteWatermarkedConfirm` → `DELETE /api/images/[id]/watermarked` (≈ 527)

**`src/components/profile/ProfileEditorForm.tsx`**

- Photo upload/remove `POST|DELETE /api/profile/photo` (≈ 110, 158)
- Logo upload/remove `POST|DELETE /api/profile/logo` (≈ 178, 222)
- `handleSubmit` profile save (≈ 249)
- Hard-coded `/dashboard/profile` after save and on Cancel (≈ 295, 319, 591)

If any of these three components is copied into `/artists`, all of the logic above is duplicated and will drift. Until section 3 is done, the artist pages must import them unchanged.

---

## 2. What to duplicate for the artist UI (presentation only)

| Creator file | Artist copy | Status | Contains logic? |
|---|---|---|---|
| `app/dashboard/layout.tsx` | `app/artists/layout.tsx` | Done | No (nav, branding) |
| `app/dashboard/page.tsx` | `app/artists/page.tsx` | Done | No (redirect) |
| `app/dashboard/videos/page.tsx`, `videos/layout.tsx` | `app/artists/videos/*` | Done | No — composes `useVideos`, `useImages`, `VideoGrid`, `ImageGrid`, `UploadModal` |
| `app/dashboard/images/page.tsx` | `app/artists/images/page.tsx` | Done | No — composes `useImages`, `ImageGrid`, `ImageUploader` |
| `app/dashboard/upload/page.tsx` | `app/artists/upload/page.tsx` | Done | No — composes `MediaUploader` |
| `app/dashboard/profile/page.tsx`, `profile/edit/page.tsx` | `app/artists/profile/*` | Done | No — composes `UserProfile`, `ProfileEditorForm` |
| — | `app/artists/users/page.tsx` | Done | No — calls `/api/artist-admin/*` |
| `components/video/VideoGrid.tsx` (markup only) | `app/artists/_components/ArtistVideoGrid.tsx` | After section 3 | Must use `useVideoActions` |
| `components/image/ImageGrid.tsx` (markup only) | `app/artists/_components/ArtistImageGrid.tsx` | After section 3 | Must use `useImageActions` |
| `components/profile/ProfileEditorForm.tsx` (markup only) | `app/artists/_components/ArtistProfileForm.tsx` | Optional, after section 3 | Must use `useProfileEditor` |
| `components/profile/PublicProfileCard.tsx` | `components/profile/ArtistPublicProfileCard.tsx` | New design (Andrew) | No |

Not duplicated (creator/staff only): `app/dashboard/settings/**`, `components/settings/**`.
Not duplicated (role-agnostic, shared): auth pages `(auth)/**`, `/v/[id]`, `/i/[id]`, `/embed/**`, `/p/[code]`, `/scan`, `/presentation/**`, `VideoPlayer`, `PublicImageView`, `PublicVideoPageContent`.

---

## 3. Refactor required in shared code (core team, before Andrew restyles grids/forms)

Move logic out of the three mixed components into hooks; both UIs then render their own markup over the same hooks.

1. **`src/hooks/useVideoActions.ts`** — from `VideoGrid`: play URL, create watermark, watermark status polling + job matching, envelope (blurred encrypted) download, delete, delete watermarked, verification callback.
2. **`src/hooks/useImageActions.ts`** — from `ImageGrid`/`ImagePairCard`: create watermark, envelope download, delete, delete watermarked.
3. **`src/lib/download-blob.ts`** — single blob-download helper used by both hooks (today: inline in `VideoGrid`, function in `ImageGrid`).
4. **`src/hooks/useProfileEditor.ts`** — from `ProfileEditorForm`: photo/logo upload and remove, save.
5. `VideoGrid`, `ImageGrid`, `ProfileEditorForm` keep their current markup and call the new hooks. Creator UI behaviour is unchanged; verify with existing tests (`VideoGrid.test.tsx`, profile tests).

Result: every watermark, blur/envelope, verification or upload change is made once, in a hook / `lib` / API, and reaches both UIs.

---

## 4. Where the artist branch condition goes

One helper, used everywhere a path depends on role:

```ts
// src/lib/app-role.ts
export function uiBasePath(role: string | null | undefined): "/artists" | "/dashboard" {
  return isArtistRole(role) ? "/artists" : "/dashboard";
}
```

| # | Location | Today | Change |
|---|---|---|---|
| 1 | `src/utils/supabase/middleware.ts` | Role routing `/dashboard` ↔ `/artists`, `/artists/users` only for `artist_admin` | Done. This is the enforcement point. |
| 2 | `src/utils/supabase/middleware.ts` root/auth redirect + `src/app/page.tsx` (≈ 16) | Authenticated `/`, `/login`, `/register` → `/dashboard/videos` | Middleware redirects to `uiBasePath(role)`; root page has no `ProfileProvider`, so its client fallback reads the role directly or is removed |
| 3 | `src/components/auth/LoginForm.tsx` (≈ 22) | Default `/dashboard/videos` | Use `uiBasePath(role)` after sign-in |
| 4 | `src/components/auth/RegisterForm.tsx` (≈ 209) | `/dashboard/videos` | `uiBasePath` (new sign-ups are `user`, so unchanged today; needed for the later artist sign-up) |
| 5 | `src/components/profile/ProfileEditorForm.tsx` (≈ 295, 319, 591) | `/dashboard/profile` | Prop `profileHref` (artist page passes `/artists/profile`) or `uiBasePath` |
| 6 | `src/app/dashboard/layout.tsx` / `src/app/artists/layout.tsx` | Separate shells | No condition — the route itself is the branch |
| 7 | `src/app/artists/layout.tsx` | `isArtistAdminProfile` shows **Artists** nav | Done |
| 8 | `src/app/dashboard/settings/users/page.tsx` | Staff manage roles incl. artist roles | Done |
| 9 | `src/app/profile/[userId]/page.tsx` (≈ 126) + `src/app/api/profile/[userId]/route.ts` (≈ 33) | Always `PublicProfileCard`; public API does not return role | Add `role` (or `is_artist`) to the public select; render `ArtistPublicProfileCard` when the owner is an artist. `/p/[code]` and `/scan` resolve to this page, so they follow automatically. |
| 10 | `/v/[id]`, `/i/[id]`, `/embed/**` | Shared public watch/verify pages | No branch now. Same mechanism as #9 if artist branding is wanted later; verification logic stays shared. |
| 11 | `src/lib/email.ts` (≈ 192) | Watermark-complete email links `/dashboard/videos` | Works via middleware redirect; optional: pass recipient role and use `uiBasePath` |

Nowhere else needs a role condition: hooks, `lib/`, API routes and the shared logic components behave identically for both roles (data scoping is by `user_id` RLS, not by UI).

---

## 5. Order of work

1. Core team: section 3 refactor (hooks + `download-blob`), creator UI unchanged, tests green.
2. Core team: `uiBasePath` + branch points 2–5 and 9 (API field).
3. Andrew: restyle `app/artists/**`; build `ArtistVideoGrid`, `ArtistImageGrid`, `ArtistPublicProfileCard` (and optionally `ArtistProfileForm`) on top of the shared hooks — markup only.
4. Rule for review: a PR under `app/artists/**` that contains `fetch(`, `/api/`, or imports from `@/lib/saivd-envelope`, `@/lib/wasabi*`, watermark or verification modules is rejected — logic belongs in shared hooks. (Exception: `app/artists/users/page.tsx` calling `/api/artist-admin/*`.)
