# Artists page map

Use these names exactly in reports, plans, branch descriptions, and commit messages. Put the URL next to the name the first time you mention it.

## A. Pages we build (signed-in artist tool, `src/app/artists/**`)

1. **Dashboard** — `/artists/dashboard`  
   The artist's home. A grid of everything they've registered. Replaces Old My Media.

2. **Register page** — `/artists/upload`  
   Three steps to register a clip or image, ending on the receipt on the same page. The nav link for it still says “Upload” on main (Header nav polish renames it to “Register” locally).

3. **Work page** — `/artists/work/video/[id]` and `/artists/work/image/[id]`  
   One piece, for its owner only, signed in: player, Copy link, Download, the registration record, and a License button that only opens a preview note. Visitors never see it.

4. **Profile** — `/artists/profile`  
   The artist's showcase: dark header, photo, Videos / Images / About tabs, Subscribe.

5. **Profile editor** — `/artists/profile/edit`  
   The form for the Profile fields. Owner only.

6. **Header nav** — the bar at the top of every artist page (Dashboard, Upload/Register, Profile, Settings, Discover).

## B. Old and sample pages in `src/app/artists` (don't build on these)

7. **Old My Media** — `/artists/videos`  
   The old library, with the old Upload Media popup. Login still lands here. `/artists` also redirects here.

8. **Discover mock** — `/artists/discover`  
   Admin-only sample of a discovery page. Not the planned Public discovery home.

9. **Sample register pages** — `/artists/register` and `/artists/register/receipt/[id]`  
   Early samples of the Register page. Due to be deleted.

10. **Sample artist page** — `/artists/by/[handle]`  
    Early sample of the Profile (still exists; mock data).

Also present in code (same bucket — don't build on these):

- **Artists root** — `/artists` (redirects to Old My Media today)
- **Old My Images** — `/artists/images`
- **Sample licensing page** — `/artists/license/[id]` (to delete)
- **Users redirect** — `/artists/users` → `/artists/settings/users`

## C. Elon's pages (outside our folder, never edit)

11. **Validation page** — `/v/[id]` and `/i/[id]`  
    The public page for one piece: watermarked copy, no sign-in. Share links open it, and it's where the QR code should open. Don't call it the share page or the public work page.

12. **Old public profile** — `/profile/[userId]`  
    Elon's public artist page. The player's QR code opens this today.

13. **Settings** — `/artists/settings/**`  
    Account settings. Off limits. (Index redirects to users; also `general`, `admins`, `activity`, `users`, `users/[id]`.)

## D. Not built yet

14. **Licensing page** — in the mockups only. The Work page's License button opens a preview note instead. (`/artists/license/[id]` is sample-only.)

15. **Public discovery home** — a separate public front door for visitors. Being designed in another thread. No URL or code yet.

## Pairs that get mixed up

- **Work page** vs **Validation page**: both show one piece with a player. Work page = the owner's internal page with the registration record, signed in. Validation page = the public page visitors and QR scans should land on.
- **Dashboard** vs **Old My Media**: both are grids of the artist's own work. Dashboard is the new one.
- **Register page** vs **Sample register pages** vs the Upload Media popup on Old My Media: only `/artists/upload` is the real one.
- **Profile** vs **Sample artist page** vs **Old public profile**: only `/artists/profile` is ours and live.
- **Licensing page** vs **Sample licensing page**: real licensing isn't built; `/artists/license/[id]` is sample only.

## Mockup preview screens → these names

- 1 Work page and 1c QR scan: design for a public view of one piece. Live today that splits in two: the Work page (owner) and the Validation page (public, Elon's).
- 1b Licensing page: Licensing page, not built.
- 2 Artist page: the Profile. 2p is an earlier design kept for comparison.
- 3 Register a clip: the Register page.
- 4 Dashboard: the Dashboard.
- 5 Discovery hub (earlier, artist-side): the Discover mock.
- 6 Public viewer home: the Public discovery home, not built.

## Header nav links (main)

| Label | Opens |
|---|---|
| Saivd Artists (logo) | `/artists` → Old My Media |
| Dashboard | Dashboard `/artists/dashboard` |
| Upload | Register page `/artists/upload` |
| Profile | Profile `/artists/profile` |
| Settings | Settings `/artists/settings` (artist admin only) |
| Discover | Discover mock `/artists/discover` (artist admin only) |
