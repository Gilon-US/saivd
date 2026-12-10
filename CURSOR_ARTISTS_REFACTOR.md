# Cursor Task — Shared-Logic Refactor + Artist Branch Points

Repo: `Gilon-US/saivd` · Branch: `feature/artists-role-ui` · Background: `docs/artists/ARTIST_UI_CODE_REVIEW.md`

## Goal

Two UIs run on the same code:

- **Creator UI**: `src/app/dashboard/**`, for roles `user`, `admin` and `superuser`.
- **Artist UI**: `src/app/artists/**`, for roles `artist` and `artist_admin`.

All logic must exist once and be shared. That covers data fetching, upload, watermarking, watermark status polling, the blurred encrypted `.saivd` download (envelope), verification, delete and profile saving. The artist UI may only add markup and styling on top of shared hooks.

This task does two things:

1. Moves the logic out of three mixed UI components into shared hooks.
2. Puts the role branch in every place a path depends on role.

**The creator UI must look and behave exactly as it does today.**

## Hard rules

- Do **not** change any API route under `src/app/api/**`, with one exception: Task 7.
- Do **not** change `src/lib/saivd-envelope.ts`, `src/lib/wasabi*.ts`, any watermark or verification module, or `supabase/**`. In the middleware, change only the redirect target described in Task 6.
- Do **not** change the markup, styling, copy or toasts of `VideoGrid`, `ImageGrid` or `ProfileEditorForm`. Only move their logic into hooks.
- Move code; do not rewrite it. Keep request URLs, payloads, toast texts, filenames and error handling identical.
- No new dependencies.
- Keep each task in its own commit, with a message prefixed `refactor(shared):` or `feat(artists):`.

---

## Task 1 — `src/lib/download-blob.ts`

Create one helper that triggers a browser download from a `Blob` and a filename.

- **Source:** `downloadBlob` in `src/components/image/ImageGrid.tsx`, around line 28.
- **Also replace:** the inline anchor/`createObjectURL` code in `VideoGrid.handleDownloadEnvelope`, around line 309.
- **Export:** `downloadBlob(blob: Blob, filename: string): void`, with the same behaviour as today (append the anchor, click it, remove it, revoke the URL).
- **Use it** from the new hooks in Tasks 2 and 3.

## Task 2 — `src/hooks/useVideoActions.ts`

Move all non-render logic from `src/components/video/VideoGrid.tsx` into this hook.

| Logic | Current location in VideoGrid (approx. line) |
|---|---|
| Playback URL fetch `GET /api/videos/[id]/play?variant=…` | 130, 166 |
| Create watermark `POST /api/videos/[id]/watermark` | `handleCreateWatermark`, 348 |
| Watermark status polling `GET /api/videos/watermark/status`, plus the job-to-video matching, `pendingJobs`, `latestPollJobsRef` and `needsStatusPolling` | 415–590 |
| Blurred encrypted download `GET /api/videos/[id]/envelope?variant=…` | `handleDownloadEnvelope`, 309 |
| Delete `DELETE /api/videos/[id]` | `handleDeleteConfirm`, 611 |
| Delete watermarked `DELETE /api/videos/[id]/watermarked` | `handleDeleteWatermarkedConfirm`, 259 |
| Verification callback | `handleVerificationComplete`, 119 |

What the hook should look like:

- **Input:** `useVideoActions({videos, onRefresh, onSilentRefresh})`.
- **Return:**
  - the state the grid renders today (pending jobs, dialog state, player state, busy flags);
  - action functions: `play`, `createWatermark`, `downloadEnvelope`, `requestDelete`, `confirmDelete`, `cancelDelete`, `requestDeleteWatermarked`, `confirmDeleteWatermarked`, `cancelDeleteWatermarked`, `closePlayer`, `onVerificationComplete`.
- **Toasts:** keep calling `useToast` inside the hook, with identical texts.
- **`VideoGrid`:** calls the hook and keeps only rendering. Its props and exported types stay unchanged.

## Task 3 — `src/hooks/useImageActions.ts`

Move all non-render logic from `src/components/image/ImageGrid.tsx` (`ImagePairCard` and `ImageGrid`) into this hook.

| Logic | Current location (approx. line) |
|---|---|
| Create watermark `POST /api/images/[id]/watermark` | `ImagePairCard.handleCreateWatermark`, 172 |
| Blurred encrypted download `GET /api/images/[id]/envelope?variant=…` | `ImagePairCard.handleDownloadEnvelope`, 208 |
| Delete | `ImagePairCard.handleDelete`, 239 |
| Delete watermarked `DELETE /api/images/[id]/watermarked` | `ImageGrid.handleDeleteWatermarkedConfirm`, 527 |

How to split it:

- Write a per-image hook, `useImageActions(image, {onRefresh, onDelete})`, for the card actions.
- Put the delete-watermarked dialog state either in a grid-level hook, `useImageGridActions`, or in the same file.
- `ImageGrid` and `ImagePairCard` keep only rendering. Props stay unchanged.
- Leave `useImageWatermarkVerification` as it is (it is already a hook).

## Task 4 — `src/hooks/useProfileEditor.ts`

Move the logic out of `src/components/profile/ProfileEditorForm.tsx`:

- photo upload and remove (`/api/profile/photo`, around lines 110 and 158);
- logo upload and remove (`/api/profile/logo`, around lines 178 and 222);
- form state and save (`handleSubmit`, around line 249).

Then:

- `ProfileEditorForm` keeps the markup and calls the hook.
- Add an optional prop to `ProfileEditorForm`: `profileHref?: string`, defaulting to `"/dashboard/profile"`. Use it for the redirect after save (around line 295) and both Cancel links (around lines 319 and 591).
- In `src/app/artists/profile/edit/page.tsx`, render `<ProfileEditorForm profileHref="/artists/profile" />`.

## Task 5 — `uiBasePath` helper

In `src/lib/app-role.ts`, add:

```ts
export function uiBasePath(role: string | null | undefined): "/artists" | "/dashboard" {
  return isArtistRole(role) ? "/artists" : "/dashboard";
}
```

Add unit tests to `src/lib/__tests__/app-role.test.ts`:
- `artist` and `artist_admin` return `/artists`;
- `user`, `admin`, `superuser`, `null` and unknown values return `/dashboard`.

## Task 6 — Branch points (client redirects)

Use `uiBasePath` in each of these places.

1. **`src/utils/supabase/middleware.ts`**: the redirect for an authenticated user on `/`, `/login` or `/register` currently goes to `/dashboard/videos`.
   - Change it to `` `${uiBasePath(role)}/videos` ``.
   - Read the role with the same `profiles.role` lookup the middleware already uses for `/dashboard` and `/artists`.
   - Treat the bootstrap superuser email as `superuser`.
   - Change nothing else in the middleware.
   - Also update `src/app/page.tsx`, around line 16. Its `router.push("/dashboard/videos")` is a client-side fallback; the root page has no `ProfileProvider`, so read the role the same way as in item 2, or simply remove that redirect, since the middleware handles `/`.
2. **`src/components/auth/LoginForm.tsx`**, `getRedirectPath`, around line 22.
   - If `redirectTo` is present, keep using it.
   - Otherwise, after `signInWithPassword` succeeds, read the user's role with `supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()`.
   - Redirect to `` `${uiBasePath(role)}/videos` ``. On any error, fall back to `/dashboard/videos`.
3. **`src/components/auth/RegisterForm.tsx`**, around line 209. Same pattern as LoginForm: new sign-ups are `user` today, so behaviour is unchanged.

The `/dashboard` ↔ `/artists` role routing in the middleware remains the enforcement point; these changes only avoid a double redirect.

## Task 7 — Public profile branch (the one allowed API change)

1. In `src/app/api/profile/[userId]/route.ts`, around line 33:
   - add `role` to the `select`;
   - in the response, return `is_artist: isArtistRole(role)`;
   - **do not return `role` itself** (staff roles must not be exposed publicly).
2. Update the response type and the tests in `src/app/api/profile/__tests__/` and `src/app/api/profile/[userId]/__tests__/`.
3. Create `src/components/profile/ArtistPublicProfileCard.tsx`. For now it is a placeholder that renders `<PublicProfileCard profile={profile} />`, so there is no visual change; Andrew will design it.
4. In `src/app/profile/[userId]/page.tsx`, around line 126, render `ArtistPublicProfileCard` when `profile.is_artist`, otherwise `PublicProfileCard`.

The QR routes `/p/[code]` and `/scan` both redirect to `/profile/[userId]`, so they follow automatically. Do not change them.

## Out of scope

- `/v/[id]`, `/i/[id]`, `/embed/**`, `/presentation/**`: no change.
- `src/lib/email.ts` links (the middleware redirect covers them).
- Any visual or design change to the artist UI (that is Andrew's work).
- `src/app/dashboard/settings/**`.

---

## Verification

Run after every task.

```bash
npm run lint
npx tsc --noEmit 2>&1 | grep -v "__tests__" | grep "error"   # must print nothing new
npx jest src/components/video src/components/image src/components/profile src/components/auth src/lib/__tests__/app-role.test.ts src/app/api/profile
```

`npm run typecheck` already reports errors in some existing test files, such as `watermark.test.ts` and `useFrameAnalysis.test.ts`. Do not fix those, and do not add new ones.

Manual check with `npm run dev`:

- **Creator:** log in. You land on `/dashboard/videos`. Play, create a watermark (status updates appear), download the encrypted copy (`.saivd`), delete, and delete the watermarked copy, for both videos and images. Edit the profile, save, and Cancel; you return to `/dashboard/profile`.
- **Artist:** log in. You land directly on `/artists/videos` with no flash of `/dashboard`. Run the same actions; they work identically. Edit the profile; you return to `/artists/profile`.
- **Public profile:** an artist's `/profile/<id>` renders through `ArtistPublicProfileCard`, and still looks the same for now. A creator's profile is unchanged. The API response has no `role` field.

## Done when

- [ ] No `fetch(` calls remain in `VideoGrid.tsx`, `ImageGrid.tsx` or `ProfileEditorForm.tsx`.
- [ ] `src/app/artists/**` contains no `fetch(` except `artists/users/page.tsx` calling `/api/artist-admin/*`.
- [ ] The creator UI is visually and behaviourally unchanged.
- [ ] Lint is clean, there are no new type errors, and the listed jest suites pass.
- [ ] One commit per task.
