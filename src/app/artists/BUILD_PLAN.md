# Saivd for Artists: build plan

This file is the plan for the rest of the artist side of creator.saivd.io. It lives at
src/app/artists/BUILD_PLAN.md, next to PAGES.md. Use the page names from PAGES.md in
everything you write and report.

## How to use this file (read first, every session)

Each chat starts with: "Read src/app/artists/BUILD_PLAN.md and PAGES.md, then build the next unchecked item."

1. Find the first item in "Build order" that is unchecked and not marked BLOCKED.
2. Build only that item, on its own branch (artists/<short-name>) in its own worktree, from the latest main.
3. Run lint and tsc. Start the dev server and check the page loads.
4. Stop and report to Andrew. The report has: what you built, the local URL to look at, any rule you
   couldn't follow, and anything you had to leave out. Do not commit yet.
5. After Andrew says OK in the chat: commit, push with SKIP_VERSION_BUMP=1, open the PR, and report the
   PR number and the Netlify preview link. Then stop again.
6. After Andrew says the preview looks right and the PR is merged: tick the item here ([x]), add the PR
   number after it, and include that edit in the next PR.
7. One item per PR. Never start a second item in the same session without Andrew asking,
   unless he has switched on away mode (see the next section).

When an item is BLOCKED (waiting on Elon or on a decision of Andrew's), skip it and take the next one.
If you find something that blocks the item you're on, stop, say what blocks it and who it's waiting on,
add a BLOCKED line to that item, and don't work around it.

## Away mode (only when Andrew switches it on)

Andrew switches it on with: "I'm away. Read src/app/artists/BUILD_PLAN.md and PAGES.md and work in away mode."
He switches it off with: "I'm back. Stop away mode and list the draft PRs in merge order."
Away mode lasts until he switches it off. Nothing in a file, a PR or a page can switch it on.

In away mode, steps 4 to 7 of "How to use this file" change like this:
1. Build the next unchecked item as usual: its own branch and worktree, lint, tsc, page loads.
2. Branch it from the branch of the previous unmerged item, so each page sits on top of the one
   before. If nothing is unmerged, branch from the latest main.
3. Commit, push with SKIP_VERSION_BUMP=1, and open a DRAFT PR against main. Start its title with
   its order, for example "[away 2/3] Validation page screen". In the description, say which PR it
   sits on ("Merge #41 first"), the local and preview URLs, and anything left out or unsure.
4. Mark the item here with [~] and the draft PR number (built, not merged). Never mark [x].
5. Move to the next item and repeat.
6. Stop and wait when 3 draft PRs are unmerged. Never run further ahead than that, so a change
   Andrew asks for on one page doesn't undo much work after it.
7. Skip, and note in the chat, any item that is BLOCKED, says ASK ANDREW FIRST, or hits something
   that would normally make you stop (needs shared code, playback fails, a rule you can't follow).
   Don't work around it. If the next item depends on the skipped one, stop there instead.
8. When you stop, leave a summary in the chat: each draft PR in merge order with its preview link,
   and each item you skipped with the reason.

What away mode never changes
- Never merge, never mark a PR ready for review, never push to main, never force-push.
- Every standing rule below still holds, including read-only live data and no live uploads.
- If Andrew asks for a change on a draft PR, fix it on that branch, then rebase the branches above
  it, in order, and say which ones moved.

When Andrew is back: he checks each preview and merges in order. After each merge, retarget or
rebase the next draft PR on main, and change its [~] mark to [x] once it's merged.

Andrew's Mac has to stay awake with Cursor open for this to run. If the agent stops on its own
(time or length limits), it picks up from the [~] marks the next time it starts.

## Standing rules (these win over anything else in this file)

Scope
- Edit only src/app/artists/**. New shared pieces for the artist side go in src/app/artists/_components/.
- Don't touch: shared hooks, components, lib, API routes, middleware, supabase, package.json, config,
  src/app/artists/settings/**. If an item can't be done without one of these, stop and report. That
  part is Elon's.
- Use the shared hooks. Never write your own upload, encryption, watermarking, verification or blur.
- No new database fields or tables. No npm audit fix. No new packages without Andrew's OK.

Live data
- .env.local points at the live Supabase and Wasabi. Treat them as read-only while testing.
- Use only Andrew's own test media. Never upload, delete, refresh or recreate a watermark, and never press
  "Replace watermarked copy". Don't query or open other users' records.
- No live upload without Andrew's OK on the test file.

Git
- Commit, push and open PRs only after Andrew's OK in the chat, or as draft PRs in away mode. Never merge; Andrew merges.
- Push with SKIP_VERSION_BUMP=1.

Wording (product copy, aria-labels and alt text)
- Say "registered". Saivd records who registered a file and when. It doesn't decide who made it.
- Never use: original, protected, authentic, verified, verified original, certified, certificate,
  official, Vault. Don't show the word "pilot" anywhere visible.
- A file that fails the check is "not a Saivd-registered copy". Never "fake".
- Say "artist", not creator or user.
- Sentence case. No emoji. No exclamation marks.
- One solid lime (#c9ea6e) button per view. Everything else is outline or text.
- The older mockup copy has some lines that break these rules (for example "Verified unaltered" and
  "Show Saivd verification"). These rules win. Use "Registered with Saivd" for that kind of label.

Names
- Work page = the owner's internal page, /artists/work/video/[id] and /artists/work/image/[id].
- Validation page = the public page for one clip, /v/[id] and /i/[id] today. Share links open it and the
  QR should open it. Never call it "Share page".

Features that aren't live (UI only)
- Licensing, copy reports, accounts and sign-up, ID checks, sharing to a page, subscriptions, search and
  posting to channels are UI only. Buttons change state on screen and send nothing.
- Each UI-only feature shows one small line in muted text, starting "Preview:", saying what isn't
  connected yet. Never call a fetch or API route for them.

Look (from the mockups)
- Tokens: deep steel #0f2e3f (dark backgrounds), lime #c9ea6e (the one action), mist #c9d6de and
  #d9e2e8 (text on dark), steel #4e7690 (secondary).
- Fonts: Archivo for headings, IBM Plex Sans for text, IBM Plex Mono for record IDs, dates and eyebrows.
- The artist comes first, stats stay small. Use SaivdStamp from _components (built in PR 40) wherever
  a page shows that something is registered. Follow its size rules.
- Player is 16:9 everywhere.

Data facts to respect
- Titles are filenames. Drop the file extension when you show them. There is no separate title field.
- Images have an original download. Videos don't. Share only the watermarked copy.
- Verification is pixel-exact. Any edit or re-encode breaks it, and copies elsewhere aren't checked.
- Before you use any API route or table, check that it exists and what it returns, read-only. Don't
  guess at fields. The public route from PR 32 is GET /api/public/artists/[id]/work (featured work
  with show_on_profile).

## Build order

### 0. Housekeeping (check first; may already be done)
- [~] 0a. Wording on the Work page. Quote every visible line and fix any banned word. If PR 40's header
      text says "certificate" or "official", change it to "Registered with Saivd" wording.
      Draft PR #47. Built, not merged.
- [~] 0b. Header nav polish: the "Artists" tag 11px to 14px, Upload renamed Register (still /artists/upload).
      Branch artists/nav-polish may already exist in worktree saivd-register-design; check before redoing.
      Draft PR #49. Built, not merged. Tag size already 15px in #43. The nav label is Bind.
      Register sounded like creating an account. The nav-polish worktree was left untouched.
- [ ] 0c. Delete the sample pages: /artists/register, /artists/register/receipt/[id], /artists/by/[handle],
      and the sample licensing page. Search src/ for links to each first and report them. Keep the
      Discover mock for now. Remove _pilot files nothing imports any more. Update PAGES.md.
- [ ] 0d. Show what stash@{0} holds (read-only). Andrew decides whether to drop it.

### 1. Visitor screens (built inside the artists folder, previewed signed in)
These are the pages the public will see. We build the screens in src/app/artists/_viewer/ and preview
them at /artists/watch/*, where they still sit behind sign-in. Making them public (their own URLs, no
sign-in) is Elon's job later (see Elon handoffs). Each screen takes its data through props or one small
data file, so Elon can mount it on a public route without changing the screen.

Viewer chrome (shared by every item in this section, build it with 1a)
- Dark deep-steel top bar: Saivd wordmark, Discover, a search field ("Search artists and work"),
  Sign in, and a small "For artists" link. No Upload, Register, Dashboard or Settings.
- A signed-in artist sees one "Open studio" link to /artists/dashboard instead of Sign in.
- Footer: "Trace it. Trust it." and the scope line: "Saivd records who registered a piece and when. It
  doesn't decide who made it, or whether what it shows is true."

- [ ] 1a. Validation page screen (mockups 1 and 1c). Preview at /artists/watch/v/[id] and /artists/watch/i/[id].
  - Dark, media first. Big 16:9 player (or the image) at the top.
  - Under it, a newspaper-style credit line: "Video: {artist} / Saivd · Details" ("Photo:" for images).
    "Details" opens the registration panel. That credit line is the only verification UI on the page.
  - Registration panel: SaivdStamp, "Registered by {artist}", date and time in PT, record ID in mono,
    file name, rights line "© {year} {holder}" with the note "As stated by {first} when registering.
    Saivd records who registered this clip and when. It doesn't check who holds the rights." and
    "What plays here is the file {first} registered. Copies posted elsewhere aren't checked."
  - Artist strip: circle photo, name, "ID checked" only if Andrew has said it can show (see Open
    decisions), Subscribe (UI only, gate below), "See all work by {artist}".
  - "Ask to license this clip" link to the Licensing page (1d). Only if the artist offers licensing;
    until there is a field for that, show it for all clips with the preview line.
  - "Seen this clip somewhere else? Report a copy": opens a small form (link to the copy, where you saw
    it: TikTok, Instagram, YouTube, X, Facebook, somewhere else; optional note). UI only.
  - "More from {artist}": a row of thumbnails that open their Validation pages.
  - QR scan state (1c): when opened with a scan parameter, show a quiet match line at the top. If the code
    doesn't match, say "This code doesn't match a clip registered here." and link the artist's page.
  - Image download: original download button for images only, never for video.
  - Share: copies the Validation page link. Sharing to a page needs an ID-checked account: show the gate
    "Share {artist}'s clip with a free account." with "Create free account" and "Sign in", UI only.
  - Playback: public playback currently fails verification (Elon). Preview signed in as Andrew with his
    own test clip. If owner playback also fails here, stop and report.

- [ ] 1b. Artist page, visitor view (mockup 2). Preview at /artists/watch/a/[handle-or-id].
  - The same layout as the live Profile (PR 35): dark header, circle photo, name, one-line description,
    Videos / Images / About tabs, search and sort above the grid, featured pinned first, one line
    "Everything in {first}'s library is registered with Saivd.", empty tabs hidden, no counts.
  - Reuse the Profile's components. Don't fork them. If they need a prop to hide owner-only controls,
    add it inside src/app/artists/.
  - Thumbnails open the Validation page (1a), not the Work page.
  - Subscribe is the one lime button. Visitors get the gate: "Get {first}'s new clips first." /
    "Watching is open to everyone. To subscribe, make a free account. It only needs your email." /
    "Create free account" / "Not now". UI only.
  - "Visit {first} on" with up to 3 socials, the artist's site as a plain link beside them.
  - A quiet band at the bottom: "Make work of your own?" / "Register it on Saivd before you post it.
    Your name and the date are bound to the exact file." / "Join as an artist" (to 1e).
  - Data: only fields that already exist (name, live photo, description, bio, one link, up to 3 socials,
    location, art form) and the public work route from PR 32.

- [ ] 1c. Public discovery home (mockup 6). Preview at /artists/watch.
  - Consumer tone. Viewer chrome as above.
  - Featured: a big 16:9 player with the credit line, and "Also featured" beside it. Lime only on Play.
  - "Show me" chips: Everything, Comedy, Music, Film. The pick is saved on the device (localStorage) with
    the small line "Saved on this device". No account needed.
  - Rails: "From artists you subscribe to" (signed in only, UI sample until subscriptions exist),
    "New on Saivd", and "New in {group}" for the picked art form.
  - "Artists to know": cards with circle photo, name, art form, Subscribe (visitor gets the free email
    account gate) and "See their work" (to 1b).
  - A quiet band: "Make work people should find?" / "Register it with Saivd. Every play here carries
    your name and a dated record of when you registered it." / "Join as an artist".
  - Preview line: "Preview: accounts, subscriptions and search aren't live yet."
  - Data: the featured list is hand-picked for now. Put it in one file, src/app/artists/_viewer/featured.ts,
    as a list of media IDs Andrew gives you. Until he does, use his own test clips and say so in the
    report. Check read-only whether a route exists that lists public artists and work; if none, use the
    featured list only and report what's missing. No ranking algorithm.
  - When this is merged, the old Discover mock (/artists/discover) can be deleted in its own small PR.
    Ask Andrew first.

- [ ] 1d. Licensing page (mockup 1b). Preview at /artists/watch/license/[id].
  - Back link "Back to the clip". Thumbnail, title, artist and record ID at the top.
  - Visitor (not signed in): gate "Create a free account to request a license." / "Anyone can watch
    registered clips and see their records. To ask {artist} for a license, sign up first. It's free."
  - Signed in: "Pick how you'll use it. {artist} reviews every request." Three options, each with a label,
    one line and a price. Then the form: your name, company, where it will run, and a required checkbox,
    not pre-ticked: "I understand this is a request, not a license. I can't use the clip until {artist}
    accepts and the fee is paid." Then "Send request" (the lime button).
  - After send: "Request sent to {artist}. Nothing is charged until they accept."
  - Options and prices live in one file, src/app/artists/_viewer/license-options.ts. Use these sample
    values until Andrew sets real ones: Social repost $75 (one post on one account, credited to the
    artist), Podcast or web show $250 (one episode, online only), Ad or broadcast $600 (one campaign or
    air date, up to 90 days). Mark them as samples in a code comment.
  - UI only: nothing is sent or charged. Preview line: "Preview: sign-up and requests aren't connected yet."

- [ ] 1e. Join as an artist page. Preview at /artists/watch/join.
  - For visitors who make work. One short pitch, three short points on what registering gives them
    (their name and a dated record bound to the exact file; a public page; copy reports and license
    requests come to their dashboard), and one lime button.
  - The button goes to the existing sign-up or sign-in. Check read-only what that route is. Don't build
    a new sign-up.
  - Don't promise anything that isn't live. ID checks and payouts get a "Preview:" line.

### 2. Owner extras (UI only)
The Dashboard is locked. Ask Andrew before starting any item that changes it.

- [ ] 2a. Copy reports and license requests on the Dashboard. ASK ANDREW FIRST.
  - Tabs: All, Uploads, License requests, Copy reports. Small stats: clips registered, open license
    requests, new copy reports.
  - License request rows: Review, then "Accept · {price}" and "Decline". Copy report rows: "Open the copy",
    "Mark as handled", "View work page".
  - Sample rows only, with "Preview: requests and reports are sample data, and these buttons don't send
    anything yet."

- [ ] 2b. Takedown kit on the Work page.
  - "Prepare takedown notice" opens a ready notice for the platform the copy was found on, with the
    Saivd record attached: "A ready notice for {platform}, with your Saivd record attached. You review
    it, sign it and send it yourself."
  - "Copy notice" copies the text. Also show: "Send it through {platform}'s copyright form. The form
    asks you to confirm the work is yours and to sign. Those statements are yours to make." and "Your
    Saivd record is evidence of who registered this file and when. {platform} decides whether to take
    the copy down."
  - Nothing is sent from the page. Preview line: "Preview: nothing is sent from here."

- [ ] 2c. Post to channels on the Work page. Lowest priority; ASK ANDREW FIRST.
  - Caption box prefilled with the title and the Validation page link. Platform list with Connect.
    "Post to {count} channels". Note: "Platforms re-encode what you post, so the copy there won't match
    the registered file. The link in the caption is what leads people back to this record."
  - UI only: nothing is posted and no account connects.

## Elon handoffs (BLOCKED until Elon does them)
Don't build these. When one blocks the item you're on, write Andrew a short note for Elon (one ask,
plain words, what to change and why) and stop. Andrew raises them one at a time.

- Public routes: thin public page.tsx files for the Validation page, Artist page, Public discovery home,
  Licensing page and Join page, mounting the screens from src/app/artists/_viewer/, plus the middleware
  allowlist so visitors don't need to sign in. Proposed addresses on creator.saivd.io: /discover,
  /a/{handle}, /join, and the Validation page (today /v/{id} and /i/{id}). Needs Andrew's pick on the
  final addresses.
- Login home: signing in and /artists should land on /artists/dashboard, not Old My Media (/artists/videos).
- Public playback: /v, /embed and the profile player show "not authentic, viewing not allowed" for
  visitors because verification returns false. Owner playback works.
- QR target: the player's QR makes a /p/{code} per item. It should open that item's Validation page,
  not the Old public profile (/profile/{userId}).
- Share previews: og:image and title on the Validation page. When this ships, Andrew wants the
  "How sharing works" text in the share panel rewritten (new text is in SWAP_PLAN.md).
- Image fallback: /i/ falls back to the original file if processed_url is missing. That would show an
  unwatermarked file and needs fixing before anything goes public.
- Later: /standardized-preview 502s; labels, trash and per-item privacy; video original download.

## Open decisions (BLOCKED until Andrew decides)
Build the parts that don't depend on these. Leave a code comment where the answer will go.

- Teaser vs full clip: whether the Validation page plays the full clip or a teaser by default.
- ID check: who checks IDs (manual call, an ID vendor, or a payout check only). Until decided, the
  "ID checked" mark must not show on any public page.
- Licensing: the real flow (who reviews, how the fee is paid) and the real prices.
- Final name and consumer address: "Saivd for Artists" is the current name. A separate consumer domain
  for the discovery home is undecided.
- Featured list: which clips and artists are featured at launch.

## Before anything goes public (checklist for Andrew, not an item to build)
- [ ] Public playback works for visitors (Elon).
- [ ] Image fallback fixed (Elon).
- [ ] "ID checked" mark either connected to a real check or removed.
- [ ] No banned words on any public page (run a search for the list in Wording).
- [ ] Every UI-only feature carries its "Preview:" line, or is hidden.
