# Andrew — Cursor setup for the Artists UI

Repo: `Gilon-US/saivd` · Live app: https://creator.saivd.io · Artists UI code: `src/app/artists/**`

## Before Andrew starts (Elon)

1. Merge the branch `chore/andrew-cursor-setup`, which adds the Cursor rule `.cursor/rules/artists-ui.mdc`.
2. Invite GitHub user `andrewhwalker` to `Gilon-US/saivd` with **Write** access.
3. Send Andrew the full creator `.env.local` file out-of-band.

## Andrew's account

- Use the existing account **andrew@saivd.io** on creator.saivd.io. Its role is already `artist_admin`.
- When you sign in, you land on `/artists/videos`. **Settings** in the artist header opens `/artists/settings`.

## One-time setup (Andrew's Mac)

Cursor, Homebrew, git, gh and Node are already installed. Next.js needs Node `^18.18`, `^19.8` or `>=20`; any current LTS (22, 24 or 26) works.

Newer npm versions skip some packages' install scripts (for example `sharp`, `@tailwindcss/oxide`, `fsevents`, `unrs-resolver`) and print "not yet covered by allowScripts". Nothing depends on that today; if you later see Tailwind or image-processing errors, this is the first thing to check.

```bash
gh repo clone Gilon-US/saivd ~/code/saivd
cd ~/code/saivd
npm ci
# put the .env.local from Elon at ~/code/saivd/.env.local (git-ignored, never commit it)
npm run dev            # Webpack dev server (the ffmpeg worker setup in next.config.ts is Webpack-only)
```

- The file name must be exactly `.env.local`, with the leading dot. Mail apps such as Gmail often save the attachment as `env.local`; rename it: `mv ~/Downloads/env.local ~/code/saivd/.env.local`.
- Do not run `next dev --turbopack`: `/artists/videos` fails to build under Turbopack (the ffmpeg worker in the video player needs the Webpack config).
- Open http://localhost:3000 and sign in as andrew@saivd.io. You land on `/artists/videos`.
- `.env.local` points at the **live** Supabase project and Wasabi bucket. Anything you upload, watermark or delete locally changes real data, so use test media only.
- In Cursor: **File → Open Folder → `~/code/saivd`**. The rule `.cursor/rules/artists-ui.mdc` loads automatically (`alwaysApply`). You can confirm it in Cursor Settings → Rules.

## What the rule tells Cursor

- Edit only `src/app/artists/**`. New artist-only components go in `src/app/artists/_components/`.
- Do not edit shared code: hooks, components, `lib`, API routes, middleware, `dashboard`, `supabase`, or config. Leave `src/app/artists/settings/**` alone too, since those files re-export the staff Settings pages.
- Get data and actions from the shared hooks: `useVideos` + `useVideoActions`; `useImages` + `useImageCardActions` / `useImageWatermarkDelete`; `ProfileEditorForm` with `profileHref="/artists/profile"`; `MediaUploader` / `UploadModal`.
- Never call `/api/*` directly from artist pages, and never re-implement upload, encryption, watermarking, verification or blur.

## Daily workflow

```bash
git checkout main && git pull
git checkout -b artists/<short-description>
# ...work in Cursor...
npm run lint
npx tsc --noEmit 2>&1 | grep src/app/artists   # must print nothing
git status                                     # only src/app/artists/** changed
git add src/app/artists
git commit -m "artists: <what changed>"
SKIP_VERSION_BUMP=1 git push -u origin HEAD    # the repo's pre-push hook otherwise commits a version bump
gh pr create --base main --fill
```

Elon reviews and merges the PR.

## Current Artists UI files

| Path | What it is |
|---|---|
| `layout.tsx` | Artist shell: header, nav (Videos, Images, Profile, and Settings for `artist_admin`) |
| `page.tsx` | Redirects to `/artists/videos` |
| `videos/page.tsx`, `videos/layout.tsx` | Videos and images tabs; uses `VideoGrid`, `ImageGrid`, `UploadModal` |
| `images/page.tsx` | Images; uses `ImageGrid`, `ImageUploader` |
| `upload/page.tsx` | Upload; uses `MediaUploader` |
| `profile/page.tsx`, `profile/edit/page.tsx` | Profile view and edit (`ProfileEditorForm profileHref="/artists/profile"`) |
| `users/page.tsx` | Redirects to `/artists/settings/users` |
| `settings/**` | Re-exports of the staff Settings pages; do not edit |
