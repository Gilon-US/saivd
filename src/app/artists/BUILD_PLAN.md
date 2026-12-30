# Saivd for Artists: build plan, CREATOR repo (Gilon-US/saivd)

Version 3, Dec 16, 2026, after Andrew's call with Elon. Replaces the Dec 15 plan (v2).
Refreshed Dec 26, 2026 to match `main`.
This file lives at src/app/artists/BUILD_PLAN.md in Gilon-US/saivd. Its twin for the viewer repo lives at
src/app/artists/BUILD_PLAN.md in Gilon-US/saivd-viewer. Build here only what this file lists.

## Which repo does what (Elon, Dec 14)
- creator.saivd.io (this repo): binding, naming and verifying, plus sign-in. Nothing public-facing may
  point here, because that would expose the backend encryption processes.
- viewer.saivd.io (saivd-viewer): dashboard, work cards, profiles, discovery, and every link that leaves
  Saivd (share links, QR, public pages). Elon is building sign-in here so it carries through to the viewer.
- This repo is the artist's full repository: the unwatermarked file and the watermarked copy. A piece goes
  to the viewer by claim-by-link (a one-time link; the viewer copies the watermarked file across). The two
  databases are kept apart. Nothing here calls the viewer, and the viewer never calls this repo.
- Nothing moves from here to the viewer. The viewer rebuilds its own Binding Studio, Work page and Profile from
  scratch (its own plan). Binding Studio here stays as the artist's creator library. The Profile and Profile
  editor here stay live until the viewer Profile is public (item 2b).

## How to use this file (every session)
Opener: "Read src/app/artists/BUILD_PLAN.md and PAGES.md, then build the next unchecked item."
1. Take the first item that is unchecked and not BLOCKED or ASK ANDREW FIRST.
2. Build only that item on its own branch (cursor/artists-<short-name>) from a freshly pulled main.
   The PR tool expects the cursor/ prefix; if the repo docs say otherwise, follow them and tell Andrew.
3. Run lint and tsc. Start the dev server and check the page loads.
4. Stop and report: what you built, the local URL, any rule you couldn't follow, anything left out. Don't commit yet.
5. On Andrew's OK: commit, push with SKIP_VERSION_BUMP=1, open the PR, report its number and Netlify preview link. Stop.
6. After it's merged: tick the item ([x] and PR number) in the next PR.
7. One item per PR. If something blocks the item, stop, say what and who it waits on, add a BLOCKED line.
Away mode (only when Andrew says "I'm away... work in away mode"): stack up to 3 DRAFT PRs, each branched
from the one before, titled "[away n/3] ...", marked [~]. Never merge, never mark ready, never push to main.

## Standing rules (these win over anything else here)
Scope
- Edit only src/app/artists/**. Shared pieces for the artist side go in src/app/artists/_components/.
- Never touch: shared hooks, components, lib, API routes, middleware, supabase, migrations, package.json,
  config, src/app/artists/settings/**. If an item needs one, stop and report: that part is Elon's.
- Never commit changes outside src/app/artists/**, even if they are already sitting in the working tree.
- Use the shared hooks. Never write your own upload, encryption, watermarking, verification or blur.
- No new database fields or tables. No npm audit fix. No new packages without Andrew's OK.
Live data
- .env.local points at the live Supabase and Wasabi. Read-only while testing. Only Andrew's own test media.
- Never upload, delete, re-watermark or press "Replace watermarked copy" without Andrew's OK on the file.
Links
- No link for the outside world is ever made here: no share, private, limited, licensing or download link,
  no QR. All of them come from the viewer (Andrew, Dec 16). The one exception is the one-time claim link,
  which only the viewer can open, and that is Elon's to build.
- PR 62 turned off public share, copy, embed and QR on this side ("Public link coming soon"). Keep it that
  way. Never add a link, QR or share URL that points at creator.saivd.io, /v/, /i/, /embed/, /p/ or /profile/.
Wording (copy, aria-labels, alt text)
- Say "registered". Saivd records who registered a file and when. It doesn't decide who made it.
- Never use: original, protected, authentic, verified, verified original, certified, certificate, official,
  Vault. Never show the word "pilot". A failed check is "not a Saivd-registered copy", never "fake".
- "Artist", not creator or user. Sentence case. No emoji. No exclamation marks.
- The nav button for the bind page is "Start binding". The page heading is "Bind it before you post it."
Look
- Deep steel #0f2e3f, lime #c9ea6e (one solid lime button per view), mist #c9d6de / #d9e2e8, steel #4e7690.
- Archivo headings, IBM Plex Sans text, IBM Plex Mono for record IDs, dates and eyebrows. SaivdStamp from
  _components wherever something shows as registered.
Data facts
- Verification is pixel-exact. Any edit or re-encode breaks it. Copies elsewhere aren't checked.
- Before using any table column or API route, check in the repo that it exists. Never guess at fields.

## Build order

### 0. Tidy (do first)
- [x] 0a. (Done Dec 15, no PR: the edits were saved to ~/Downloads/remap-leftovers.diff for Elon and
      discarded locally.) Sync and report, read-only. Pull main. On cursor/artists-dashboard-old-link-remap there are
      uncommitted edits to src/lib/app-role.ts, its test and src/utils/supabase/middleware.ts. Do NOT commit
      them. Show Andrew a plain-words summary of what they change. Andrew decides: discard, or send to Elon.
- [ ] 0b. Clean up, after Andrew's OK on the list: remove the merged worktrees ~/code/saivd-login-restyle and
      ~/code/saivd-unlink-audit (move UNLINK_PUBLIC_LINKS_AUDIT.md into src/app/artists/ docs first if Andrew
      wants to keep it), delete the leftover folder ~/code/saivd-work-page, and delete local branches already
      merged into main. List everything first. Delete nothing that isn't merged.
- [x] 0c. (PR 64.) Sample pages removed: /artists/register, /artists/register/receipt/[id], /artists/by/[handle],
      /artists/license/[id]. Discover mock stays. PAGES.md updated with this refresh.
- [ ] 0d. Update PAGES.md for the split: mark each page "stays on creator", "viewer rebuilds its own" or
      "retire later", per the section "Which repo does what". Text only.

### N. Naming (Andrew, Dec 17)
- [x] N1. Dashboard retired → Studio (labels only; addresses unchanged). Page heading and tab title
      "Binding Studio" / "Binding Studio | Saivd for Artists". Hero line under eyebrow: "Watermark, bind and
      store your originals." Header: Studio · Library · Profile · Discover, then Start binding (lime),
      name/email, account menu (Preferences, Billing, Pricing, Settings for staff, Log out). Library opens
      https://viewer.saivd.io/artists/videos (same tab, signed-in artists). Preferences opens
      https://viewer.saivd.io/artists/preferences. Vault copy → "Your Binding Studio holds". "On profile"
      toggle → "Add to Library" (same claim-link behavior).

### 1. Binding and naming (this repo's real job)
- [x] 1a. Title and caption. PR 53 saves a title and caption from the Bind flow onto videos and images.
      Migration file `supabase/migrations/20261213000000_media_title_caption.sql` is in the repo. Whether
      that migration is applied on the hosted database is unchecked (see Open on main).
- [ ] 1b. Category picker shipped on the Bind page as an optional pick, with no Preview line. The list is
      Comedy, Music, Film, Documentary, News, Celebrity and entertainment, Portrait, Fashion, Sports, Art and
      design, in `src/app/artists/_components/saivd-for-artists/contentCategories.ts`. The category is not
      saved. Persistence waits on a category column (Elon).
- [ ] 1c. Live portrait capture at /artists/verify (planned Dec 12, never built). UI only: front camera,
      head-and-shoulders guide, 3-2-1 countdown, fixed square crop, same output size for everyone, no file
      picker or upload option, nothing saved or uploaded, photo dropped when the page closes. No packages:
      if the flat backdrop needs one, stop and say which and why. Storage and liveness checks are Elon's.
- [ ] 1d. ASK ANDREW FIRST. Delete the Discover mock (/artists/discover) once the viewer's discovery home exists.
- [ ] 1e. Warning on the unwatermarked file. Wherever this repo offers a download of the unwatermarked file,
      label it "Unwatermarked file" and show, before the download starts: "This file has no watermark. Copies
      of it can't be checked or traced. To share, bring the watermarked copy to the viewer." Wording only;
      don't change how the download works. (From the Dec 16 call: the file stays downloadable, clearly marked.)

### 2. Pages the viewer rebuilds
- [ ] 2a. Binding Studio and Work page here: bug fixes only. They stay as the creator library. When the viewer
      library has its "Add from my library" button, check Binding Studio reads as the creator library
      (ASK ANDREW FIRST before any wording change).
- [ ] 2b. ASK ANDREW FIRST. Retire the Profile and Profile editor here once the viewer Profile is public.
      The creator Profile is still live. Bug fixes only until then. No new features.

## Open on main
- Migrations unchecked: title and caption columns are in the repo migration, but hosted apply is not confirmed.
- Live portrait capture (1c) is not built.
- Unwatermarked-file download warning (1e) is not on the download controls.
- Category picker is on the Bind page and is not saved.
- Creator Profile and Profile editor stay live until the viewer Profile is public.

## Elon handoffs (BLOCKED until Elon does them; raise one at a time, only when it blocks)
- Category column on videos and images. Title and caption columns are in the repo migration; hosted apply is unchecked. Asked Dec 12-13; his reply: "let's talk".
- Automatic links and sign-in from creator to viewer (Elon exploring; don't build it here).
- Profile thumbnails still load from the anonymous /api/public/images/{id}/processed route on this side.
- The shared VideoPlayer still builds a public watch URL for its verification UI.

## Open decisions (Andrew)
- ID check (manual call, ID vendor, or payout check only). Until decided, "ID checked" never shows publicly.
- When to retire the Profile and Profile editor here (2b), after the viewer Profile is public.
