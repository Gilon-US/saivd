# SAIVD Artists — Build Workplan (for Cursor)

Supersedes the separate-repo / artists.saivd.io plan.

## 0. Architecture

- The artist UI lives in the `saivd` repo under `src/app/artists/` and is served from saivd.io.
- Users are routed by `profiles.role`:
  - `artist`, `artist_admin` → `/artists/*`
  - `user`, `admin`, `superuser` → `/dashboard/*`
- Routing is enforced server-side in `src/utils/supabase/middleware.ts`. Artists requesting `/dashboard/*` are redirected to the matching `/artists/*` page; non-artists requesting `/artists/*` are redirected to `/dashboard/videos`.
- Artist pages are copies of the creator dashboard pages. They import the shared components (`VideoGrid`, `ImageGrid`, upload, `ProfileEditorForm`) and call the same `/api/*` routes. Upload, encryption envelope, watermarking and blur therefore stay identical and every core update applies to artists automatically.
- No new repo, domain, Netlify site, reverse proxy or vendored module.

## 1. Roles (done on `feature/artists-role-ui`)
| Role | Access |
|---|---|
| `artist` | `/artists` UI; own media only (owner RLS on `videos` / `images`) |
| `artist_admin` | `artist` + `/artists/users`: move accounts between `user` and `artist`. Cannot change own role, staff, or other artist admins. Not staff. |
| `superuser` | Existing rights + can assign/remove `artist_admin` (Settings → Users) |

Files:

- `supabase/migrations/20261207120000_artist_roles.sql` — role CHECK constraint + `set_user_role` rules
- `src/lib/app-role.ts` — `AppRole`, `isArtistRole`, `isArtistProfile`, `isArtistAdminProfile`
- `src/lib/server-user-role.ts` — `getArtistAdminRoleBlocker` (mirrors SQL)
- `src/utils/auth-roles.ts` — `requireArtist`, `requireArtistAdmin`
- `src/app/api/artist-admin/users` (GET list, `?q=` search) and `.../[id]/role` (POST `{role: "artist" | "user"}`)
- `src/app/api/admin/users/[id]/role` — accepts the new roles
- `src/app/dashboard/settings/users/page.tsx` — superuser **Make / Remove Artist Admin**
- `src/utils/supabase/middleware.ts`, `src/middleware.ts` — role routing, `/artists` protected
- `src/app/artists/` — layout (SAIVD Artists shell), videos, images, upload, profile, profile/edit, users
- `src/lib/__tests__/server-user-role.test.ts` — artist_admin rule tests

## 2. Andrew's work (Cursor)
Scope: `src/app/artists/**` only.

1. Restyle the artist layout and pages (own branding and design).
2. Build artist-specific screens inside `/artists`.
3. Reuse shared components as imported. If a component needs artist-only behaviour, copy only that component into `src/app/artists/_components/` and change the copy. A copied component no longer receives core updates — prefer props/wrappers over copies, and never copy anything that performs upload, envelope, watermark, verification or blur logic.
4. Never edit `src/lib/**`, `src/app/api/**`, `src/utils/**`, `src/components/**`, `supabase/**`, middleware, or config. If a task needs it, open an issue for the core team.

## 3. Rules

- Work on short feature branches → PR into `main` → Netlify preview → core-team review → merge.
- CODEOWNERS: Andrew owns `src/app/artists/**`; everything else needs core-team approval.
- Secrets never in git; `.env.local` delivered out-of-band.

## 4. Later

- Separate artist sign-up/login entry that assigns `artist` automatically (requires a change to the `handle_new_user` trigger or a server route; core team).

## 5. Acceptance

1. Artist and artist_admin users land in `/artists`; creators are unaffected.
2. artist_admin can grant/remove `artist`; cannot touch staff, other artist admins, or self.
3. Upload → normalize → watermark → envelope and blurred download work from `/artists` through the existing endpoints.
4. An artist cannot read another account's media.
5. No changes outside `src/app/artists/**` in Andrew's PRs.
