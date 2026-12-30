# Artists page map

Use these names exactly in reports, plans, branch descriptions, and commit messages. Put the URL next to the name the first time you mention it.

## A. Pages we build (signed-in artist tool, `src/app/artists/**`)

1. **Binding Studio** — `/artists/dashboard`  
   The artist's home and creator library. A grid of everything they've registered. Page title: Binding Studio. Nav label: Studio. Login and `/artists` land here.

2. **Bind page** — `/artists/upload`  
   Three steps to bind a clip or image, ending on the receipt on the same page. The nav button says “Start binding”. Title and caption are saved. The category picker is optional and is not saved.

3. **Work page** — `/artists/work/video/[id]` and `/artists/work/image/[id]`  
   One piece, for its owner only, signed in: player, Send to Library, Download, and the registration record. Visitors never see it.

4. **Profile** — `/artists/profile`  
   The artist's showcase: dark header, photo, Videos / Images / About tabs, Subscribe. Still live on creator until the viewer Profile is public.

5. **Profile editor** — `/artists/profile/edit`  
   The form for the Profile fields. Owner only. Still live on creator until the viewer Profile is public.

6. **Header nav** — the bar at the top of every artist page (Studio, Library, Profile, Discover, Start binding, account menu).

## B. Old and sample pages in `src/app/artists` (don't build on these)

7. **Old My Media** — `/artists/videos`  
   The old library, with the old Upload Media popup. Still in the tree. Some staff and dashboard redirects still land here.

8. **Discover mock** — `/artists/discover`  
   Sample discovery page. Not the planned Public discovery home.

Also present in code (same bucket — don't build on these):

- **Artists root** — `/artists` (redirects to Binding Studio)
- **Old My Images** — `/artists/images`
- **Users redirect** — `/artists/users` → `/artists/settings/users`

Sample pages removed (PR 64): `/artists/register`, `/artists/register/receipt/[id]`, `/artists/by/[handle]`, `/artists/license/[id]`.

## C. Elon's pages (outside our folder, never edit)

11. **Validation page** — `/v/[id]` and `/i/[id]`  
    The public page for one piece: watermarked copy, no sign-in. Share links open it, and it's where the QR code should open. Don't call it the share page or the public work page.

12. **Old public profile** — `/profile/[userId]`  
    Elon's public artist page. The player's QR code opens this today.

13. **Settings** — `/artists/settings/**`  
    Account settings. Off limits. Staff only (artist admin). Index redirects to users; also `general`, `admins`, `activity`, `users`, `users/[id]`, `billing`.

## D. Not built yet

14. **Licensing page** — in the mockups only. The Work page's License button opens a preview note instead.

15. **Public discovery home** — a separate public front door for visitors. Being designed in another thread. No URL or code yet.

16. **Live portrait capture** — `/artists/verify`. Planned, never built.

## Pairs that get mixed up

- **Work page** vs **Validation page**: both show one piece with a player. Work page = the owner's internal page with the registration record, signed in. Validation page = the public page visitors and QR scans should land on.
- **Binding Studio** vs **Old My Media**: both are grids of the artist's own work. Binding Studio is the live home.
- **Bind page** vs the Upload Media popup on Old My Media: only `/artists/upload` is the real one.
- **Profile** vs **Old public profile**: `/artists/profile` is the creator Profile and is still live. The viewer Profile is not public yet.

## Mockup preview screens → these names

- 1 Work page and 1c QR scan: design for a public view of one piece. Live today that splits in two: the Work page (owner) and the Validation page (public, Elon's).
- 1b Licensing page: Licensing page, not built.
- 2 Artist page: the Profile. 2p is an earlier design kept for comparison.
- 3 Register a clip: the Bind page.
- 4 Dashboard: Binding Studio.
- 5 Discovery hub (earlier, artist-side): the Discover mock.
- 6 Public viewer home: the Public discovery home, not built.

## Header nav links (main)

| Label | Opens |
|---|---|
| Saivd Artists (logo) | `/artists` → Binding Studio `/artists/dashboard` |
| Studio | Binding Studio `/artists/dashboard` |
| Library | `https://viewer.saivd.io/artists/videos` |
| Profile | Profile `/artists/profile` |
| Discover | Discover mock `/artists/discover` |
| Start binding | Bind page `/artists/upload` |
| Preferences (account menu) | `https://viewer.saivd.io/artists/preferences` |
| Settings (account menu, staff only) | Settings `/artists/settings` |
