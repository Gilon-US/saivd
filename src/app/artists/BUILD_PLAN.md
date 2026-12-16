# Saivd for Artists: build plan, CREATOR repo (Gilon-US/saivd)

Rewritten Dec 15, 2026 for the two-repo split. Replaces the Dec 12 plan.
This file lives at src/app/artists/BUILD_PLAN.md in Gilon-US/saivd. Its twin for the viewer repo lives at
src/app/artists/BUILD_PLAN.md in Gilon-US/saivd-viewer. Build here only what this file lists.

## Which repo does what (Elon, Dec 14)
- creator.saivd.io (this repo): binding, naming and verifying, plus sign-in. Nothing public-facing may
  point here, because that would expose the backend encryption processes.
- viewer.saivd.io (saivd-viewer): dashboard, work cards, profiles, discovery, and every link that leaves
  Saivd (share links, QR, public pages). Elon is building sign-in here so it carries through to the viewer.
- The Dashboard, Work page, Profile and Profile editor live here today. They are meant to move to the
  viewer. How and who moves them is an open decision (see below). Until then: fix bugs here, build nothing new.

## How to use this file (every session)
Opener: "Read src/app/artists/BUILD_PLAN.md and PAGES.md, then build the next unchecked item."
1. Take the first item that is unchecked and not BLOCKED or ASK ANDREW FIRST.
2. Build only that item on its own branch (artists/<short-name>) from a freshly pulled main.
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
Public links
- PR 62 turned off public share, copy, embed and QR on this side ("Public link coming soon"). Keep it that
  way. Never add a link, QR or share URL that points at creator.saivd.io, /v/, /i/, /embed/, /p/ or /profile/.
Wording (copy, aria-labels, alt text)
- Say "registered". Saivd records who registered a file and when. It doesn't decide who made it.
- Never use: original, protected, authentic, verified, verified original, certified, certificate, official,
  Vault. Never show the word "pilot". A failed check is "not a Saivd-registered copy", never "fake".
- "Artist", not creator or user. Sentence case. No emoji. No exclamation marks.
- The nav label for the register page is "Bind" (PR 49). The page itself still says "Register".
Look
- Deep steel #0f2e3f, lime #c9ea6e (one solid lime button per view), mist #c9d6de / #d9e2e8, steel #4e7690.
- Archivo headings, IBM Plex Sans text, IBM Plex Mono for record IDs, dates and eyebrows. SaivdStamp from
  _components wherever something shows as registered.
Data facts
- Verification is pixel-exact. Any edit or re-encode breaks it. Copies elsewhere aren't checked.
- Before using any table column or API route, check in the repo that it exists. Never guess at fields.

## Build order

### 0. Tidy (do first)
- [ ] 0a. Sync and report, read-only. Pull main. On cursor/artists-dashboard-old-link-remap there are
      uncommitted edits to src/lib/app-role.ts, its test and src/utils/supabase/middleware.ts. Do NOT commit
      them. Show Andrew a plain-words summary of what they change. Andrew decides: discard, or send to Elon.
- [ ] 0b. Clean up, after Andrew's OK on the list: remove the merged worktrees ~/code/saivd-login-restyle and
      ~/code/saivd-unlink-audit (move UNLINK_PUBLIC_LINKS_AUDIT.md into src/app/artists/ docs first if Andrew
      wants to keep it), delete the leftover folder ~/code/saivd-work-page, and delete local branches already
      merged into main. List everything first. Delete nothing that isn't merged.
- [ ] 0c. Delete the sample pages: /artists/register, /artists/register/receipt/[id], /artists/by/[handle],
      /artists/license/[id]. stash@{0} already does most of this: show it, then redo it cleanly on a new branch
      rather than applying it blind. Search src/ for links to each page first. Remove _pilot files nothing
      imports any more. Keep the Discover mock for now. Update PAGES.md.
- [ ] 0d. Update PAGES.md for the split: mark each page "stays on creator" or "moves to viewer", per the
      section "Which repo does what". Text only.

### 1. Binding and naming (this repo's real job)
- [ ] 1a. Title and caption check, read-only. PR 53 saves a title and caption from the Bind flow. Find what it
      writes to and whether a migration for those columns is in the repo. Report plainly whether a save can
      fail today. Don't test-write anything. If the column isn't confirmed, mark 1b BLOCKED (Elon).
- [ ] 1b. Category picker on the Bind page. One required pick from a fixed list: Comedy, Music, Film,
      Documentary, News, Celebrity and entertainment, Portrait, Fashion, Sports, Art and design. UI only until
      Elon confirms the category column: "Preview: the category isn't saved yet." Keep the list in one file,
      src/app/artists/_components/categories.ts, so the viewer can copy it.
- [ ] 1c. Live portrait capture at /artists/verify (planned Dec 12, never built). UI only: front camera,
      head-and-shoulders guide, 3-2-1 countdown, fixed square crop, same output size for everyone, no file
      picker or upload option, nothing saved or uploaded, photo dropped when the page closes. No packages:
      if the flat backdrop needs one, stop and say which and why. Storage and liveness checks are Elon's.
- [ ] 1d. ASK ANDREW FIRST. Delete the Discover mock (/artists/discover) once the viewer's discovery home exists.

### 2. Pages that move to the viewer
- Dashboard, Work page, Profile, Profile editor: bug fixes only until the move is decided. No new features.

## Elon handoffs (BLOCKED until Elon does them; raise one at a time, only when it blocks)
- Category column (and confirm title and caption) on videos and images. Asked Dec 12-13; his reply: "let's talk".
- Moving the Dashboard, Work page, Profile and Profile editor to the viewer: who does it and how.
- Profile thumbnails still load from the anonymous /api/public/images/{id}/processed route on this side.
- The shared VideoPlayer still builds a public watch URL for its verification UI.

## Open decisions (Andrew)
- Who moves the owner pages to the viewer, and in what order.
- ID check (manual call, ID vendor, or payout check only). Until decided, "ID checked" never shows publicly.
- What the uncommitted middleware and app-role edits were for (0a).
