# Artists design coverage audit

Audit of `main` at `12a865f` (pulled 29 Dec 2026). No code was changed.

Designed means the page uses the artists header in `src/app/artists/layout.tsx` and artists styles. Placeholder means the old default backend UI.

| route | file | artist sees | artist_admin sees | designed? | owner |
|---|---|---|---|---|---|
| `/login` | `src/app/(auth)/login/page.tsx`, `src/components/auth/LoginForm.tsx` | Sign-in form. After success, `redirectTo` if present, else `/artists/dashboard`. Bootstrap email `elon@saivd.io` goes to `/dashboard/videos`. | Same as artist, unless the account is the bootstrap superuser. | yes (auth shell) | Elon |
| `/` | `src/app/page.tsx`, `src/utils/supabase/middleware.ts` | Signed out → `/login`. Signed in with an artist role → `/artists/dashboard`. | Same as artist. | no (brief default home, then redirect) | Elon |
| `/artists` | `src/app/artists/page.tsx` | Redirects to `/artists/dashboard`. | Same as artist. | n/a (redirect) | Andrew |
| `/artists/dashboard` | `src/app/artists/dashboard/page.tsx` | Binding Studio. Sign-in landing. Empty and load errors stay on this designed page. | Same as artist. | yes | Andrew |
| `/artists/upload` | `src/app/artists/upload/page.tsx` | Bind page. Nav “Start binding”. Errors stay on the designed page. | Same as artist. | yes | Andrew |
| `/artists/work/video/[id]` | `src/app/artists/work/video/[id]/page.tsx` | Work page. Missing piece: “We couldn't find this registration record.” | Same as artist. | yes | Andrew |
| `/artists/work/image/[id]` | `src/app/artists/work/image/[id]/page.tsx` | Work page. Same missing-piece state as video. | Same as artist. | yes | Andrew |
| `/artists/profile` | `src/app/artists/profile/page.tsx` | Designed Profile. Empty: no videos or images registered yet. | Same as artist. | yes | Andrew |
| `/artists/profile/edit` | `src/app/artists/profile/edit/page.tsx` | Designed Profile editor. | Same as artist. | yes | Andrew |
| `/artists/discover` | `src/app/artists/discover/page.tsx` | Discover mock. | Same as artist. | yes | Andrew |
| `/artists/videos` | `src/app/artists/videos/page.tsx` | Old My Media. Artists header, old grid, Upload Media popup. `/dashboard/videos` remaps here. Denied settings traffic lands here. | Same page if opened. Not the sign-in landing. | mixed (artists header, old body) | Andrew |
| `/artists/images` | `src/app/artists/images/page.tsx` | Old My Images. `/dashboard/images` remaps here. | Same as artist. | mixed (artists header, old body) | Andrew |
| `/artists/billing` | `src/app/artists/billing/page.tsx` | Account-menu Billing. Shared billing panel inside the artists header. | Same as artist. | mixed (artists header, old body) | Andrew (page); Elon (shared panel) |
| `/artists/users` | `src/app/artists/users/page.tsx` | Middleware sends `role !== "artist_admin"` to `/artists/videos`. | Redirects to `/artists/settings/users`. | n/a (redirect) | Andrew (page); Elon (middleware) |
| `/artists/settings` | `src/app/artists/settings/page.tsx` | Middleware → `/artists/videos`. Settings is hidden in the account menu. | Redirects to `/artists/settings/users`. | n/a (redirect) | Elon |
| `/artists/settings/users` | `src/app/artists/settings/users/page.tsx` | Denied → `/artists/videos`. | Staff Users inside the restyled settings shell. Inner page re-exports dashboard Users. | mixed | Elon |
| `/artists/settings/users/[id]` | `src/app/artists/settings/users/[id]/page.tsx` | Denied → `/artists/videos`. | Staff user detail, re-exported from dashboard. | mixed | Elon |
| `/artists/settings/general` | `src/app/artists/settings/general/page.tsx` | Denied → `/artists/videos`. | Staff General, re-exported from dashboard. | mixed | Elon |
| `/artists/settings/admins` | `src/app/artists/settings/admins/page.tsx` | Denied → `/artists/videos`. | Staff Admins, re-exported from dashboard. | mixed | Elon |
| `/artists/settings/activity` | `src/app/artists/settings/activity/page.tsx` | Denied → `/artists/videos`. | Staff Activity, re-exported from dashboard. | mixed | Elon |
| `/artists/settings/billing` | `src/app/artists/settings/billing/page.tsx` | Denied → `/artists/videos`. | Staff billing plans, re-exported from dashboard. | mixed | Elon |
| `/dashboard` | `src/app/dashboard/page.tsx` | Artist roles remap to `/artists` → `/artists/dashboard`. | Same as artist. | n/a (redirect) | Elon |
| `/dashboard/videos` | `src/app/dashboard/videos/page.tsx` | Artist roles remap to `/artists/videos` (old My Media). Non-artist roles land here after sign-in. | Same remap as artist. | no | Elon |
| `/dashboard/images` | `src/app/dashboard/images/page.tsx` | Remap → `/artists/images`. | Same as artist. | no | Elon |
| `/dashboard/upload` | `src/app/dashboard/upload/page.tsx` | Remap → `/artists/upload`. | Same as artist. | no | Elon |
| `/dashboard/profile` | `src/app/dashboard/profile/page.tsx` | Remap → `/artists/profile`. | Same as artist. | no | Elon |
| `/dashboard/profile/edit` | `src/app/dashboard/profile/edit/page.tsx` | Remap → `/artists/profile/edit`. | Same as artist. | no | Elon |
| `/dashboard/billing` | `src/app/dashboard/billing/page.tsx` | `/billing` is not in the remap allow-list, so → `/artists/videos`. | Same as artist. | no | Elon |
| `/dashboard/settings` and `/dashboard/settings/*` | `src/app/dashboard/settings/**` | Remap allow-list miss → `/artists/videos`. | Remap → `/artists/settings/*`. | no | Elon |
| `/pricing` | `src/app/pricing/page.tsx` | Shared Pricing page from the account menu. | Same as artist. | no | Elon |
| `/forgot-password` | `src/app/(auth)/forgot-password/page.tsx` | Default auth form. | Same as artist. | no | Elon |
| `/reset-password` | `src/app/(auth)/reset-password/page.tsx` | Default auth form. | Same as artist. | no | Elon |
| `/terms` | `src/app/(auth)/terms/page.tsx` | Terms page in the auth shell. | Same as artist. | mixed | Elon |
| `/register` | `src/app/(auth)/register/page.tsx` | Redirects to `/login`. | Same as artist. | n/a (redirect) | Elon |
| `/profile/[userId]` | `src/app/profile/[userId]/page.tsx` | Public profile. | Same as artist. | no | Elon |
| `/v/[id]`, `/i/[id]` | `src/app/v/[id]/page.tsx`, `src/app/i/[id]/page.tsx` | Public validation pages. | Same as artist. | no | Elon |
| Library (nav) | `src/app/artists/layout.tsx` | Opens `https://viewer.saivd.io/artists/videos`. | Same as artist. | n/a (viewer) | viewer repo |
| Preferences (account menu) | `src/app/artists/layout.tsx` | Opens `https://viewer.saivd.io/artists/preferences`. | Same as artist. | n/a (viewer) | viewer repo |
| Claim | no creator route | Claim lives on the viewer. Creator Send to Library only mints the viewer link. | Same as artist. | n/a (viewer) | viewer repo; minting API is Elon |
| Unknown URL | Next.js default | Default 404. No `src/app/not-found.tsx`. | Same as artist. | no | Elon |
| `/presentation/expired` | `src/app/presentation/expired/page.tsx` | Default expired-scan page. | Same as artist. | no | Elon |

## Why artists see placeholders

On this `main`, stored roles `artist` and `artist_admin` share the designed Binding Studio, Bind page, Work page, Profile, and Discover mock. Sign-in sends both to `/artists/dashboard` (`homePath` in `src/lib/app-role.ts`, used by middleware, login, and `/`). The artists layout does not swap the page body by role. Settings is the header difference: `isStaffProfile` is true for `artist_admin`.

There is no rule that sends a confirmed `artist` away from `/artists`. The rule that does send a signed-in user off `/artists` is in `src/utils/supabase/middleware.ts`: `isArtist` is only `role === "artist" || role === "artist_admin"`. Any other role, including the default `user` used when the profile role is missing or unreadable, is redirected from `/artists/*` to `/dashboard/videos`. New profiles default to `user` until staff set `artist`. That account then sees the old backend library, which matches “plain artist sees the placeholder UI” if the stored role is still `user`.

A confirmed `artist` still hits placeholders on leftover routes. `/artists/videos` and `/artists/images` are the old grids under the artists header. `/dashboard/videos` remaps to `/artists/videos`, not Binding Studio. A plain artist who opens Settings is sent to `/artists/videos` by middleware (`role !== "artist_admin"`) and by `src/app/artists/settings/layout.tsx` (`requireStaff`). Login `redirectTo` can also return an artist to a placeholder URL they opened first. `/dashboard/billing` remaps to `/artists/videos`.

Same job, two versions: library is Binding Studio `/artists/dashboard` versus old My Media `/artists/videos` and `/dashboard/videos`; bind is `/artists/upload` versus `/dashboard/upload`; profile is `/artists/profile` versus `/dashboard/profile`; settings is `/artists/settings` versus `/dashboard/settings`. Artist roles that hit `/dashboard/*` are remapped into `/artists/*`. `artist_admin` keeps settings; `artist` is sent from settings to old My Media.

The routing split lives in Elon’s files: middleware, `src/lib/app-role.ts`, login and root redirects, dashboard pages, settings guards, and `profiles.role` in the database. The leftover placeholder pages `/artists/videos` and `/artists/images`, and the artists layout around them, sit in `src/app/artists/**`. Settings under `src/app/artists/settings/**` stays with Elon. No code was changed.
