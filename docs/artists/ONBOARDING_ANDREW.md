# SAIVD Artists — Onboarding Andrew (Cursor on macOS)

Goal: Andrew can change the Artists UI (`src/app/artists/**` in `Gilon-US/saivd`) from Cursor on his Mac, preview it, and ship it through PRs.

Decisions this plan follows:

- **Local secrets:** public keys only. Andrew works on the UI locally; full upload / watermark / envelope / blur flows are tested on the Netlify PR preview.
- **Version bump:** Andrew pushes with `SKIP_VERSION_BUMP=1`. Version bumps stay with the core team.

---

## Part A — Core team, before Andrew starts

1. Commit `feature/artists-role-ui`, open a PR, merge into `main`.
2. Apply `supabase/migrations/20261207120000_artist_roles.sql` to Supabase.
3. Sign contract / NDA with IP assignment; get Andrew's GitHub username.
4. Add Andrew to `Gilon-US/saivd` as collaborator with **Write**.
5. Branch protection on `main`: require PR + 1 core-team review; block force-push and direct push.
6. Add `.github/CODEOWNERS`:

   ```
   *                       @Gilon-US/core
   /src/app/artists/       @<andrew-github> @Gilon-US/core
   ```

   (Replace `@Gilon-US/core` with the actual core-team handle or individual usernames.)
7. Add the Cursor rule file `.cursor/rules/artists-scope.mdc` (content in Appendix A) and merge it to `main`.
8. Confirm in Netlify that deploy previews are on for PRs to `saivd`, and that the preview context has the environment variables needed for upload / watermark / envelope.
9. Dry run: on a clean clone, with only the public variables from Part B step 5, run `npm run dev`, sign in as an artist and open `/artists/videos`. Note which pages fail without server secrets and tell Andrew.
10. After Andrew registers on saivd.io: Settings → Users → **Make Artist Admin** on his account.
11. Send Andrew, out-of-band (e.g. 1Password): the two public Supabase values from step 5 of Part B.
12. Send Andrew the artist UI design brief (branding, assets, tone, required content) and this document.

---

## Part B — Andrew, one-time Mac setup

1. **Apple command-line tools**

   ```bash
   xcode-select --install
   ```

2. **Homebrew** — install from https://brew.sh, then:

   ```bash
   brew install git gh node
   node -v   # the repo README requires Node 18+
   ```

3. **GitHub sign-in**

   ```bash
   gh auth login        # GitHub.com → HTTPS → login with browser
   ```

   Accept the invitation to `Gilon-US/saivd` (email or github.com/notifications).

4. **Clone and install**

   ```bash
   mkdir -p ~/code && cd ~/code
   gh repo clone Gilon-US/saivd
   cd saivd
   npm ci
   ```

5. **Environment file** — create `~/code/saivd/.env.local` with exactly these lines, using the values received out-of-band:

   ```
   NEXT_PUBLIC_SUPABASE_URL=<from core team>
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<from core team>
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```

   Never commit this file (it is already git-ignored).

6. **Account** — register at https://saivd.io, then tell the core team so they make you Artist Admin.

7. **Run**

   ```bash
   npm run dev
   ```

   Open http://localhost:3000, sign in. You land on `/artists/videos`. Pages that need server secrets will not load data locally (the core team will tell you which); test those on the PR preview.

8. **Cursor**
   - Install Cursor from https://cursor.com and sign in.
   - File → Open Folder → `~/code/saivd`.
   - Confirm the rule `.cursor/rules/artists-scope.mdc` is present (Cursor Settings → Rules). It keeps the agent inside `src/app/artists/**`.
   - Optional: install the ESLint and Tailwind CSS IntelliSense extensions.

---

## Part C — Andrew, daily workflow

1. **Update `main` and branch**

   ```bash
   git checkout main && git pull
   git checkout -b artists/<short-description>
   ```

2. **Change the UI in Cursor** — only under `src/app/artists/**`:

   | What | Where |
   |---|---|
   | Shell, nav, branding | `src/app/artists/layout.tsx` |
   | Videos / images / upload | `src/app/artists/videos/`, `images/`, `upload/` |
   | Profile | `src/app/artists/profile/`, `profile/edit/` |
   | Artist role admin | `src/app/artists/users/` |
   | New screens | new folders under `src/app/artists/` |
   | Artist-only component copies (last resort) | `src/app/artists/_components/` |

   Keep importing shared components (`VideoGrid`, `ImageGrid`, upload, `ProfileEditorForm`) for anything that uploads, encrypts, watermarks, verifies or blurs.

3. **Check before pushing**

   ```bash
   npm run lint
   npx tsc --noEmit | grep src/app/artists   # must print nothing
   git status                                 # only src/app/artists/** changed
   ```

   (`npm run typecheck` currently reports errors in existing test files outside your folder; only errors under `src/app/artists` are yours.)

4. **Commit and push**

   ```bash
   git add src/app/artists
   git commit -m "artists: <what changed>"
   SKIP_VERSION_BUMP=1 git push -u origin HEAD
   ```

5. **Open the PR**

   ```bash
   gh pr create --base main --fill
   ```

6. **Test on the preview** — open the Netlify preview link on the PR. Sign in as an artist and test the full flows: upload video / image → processing → watermark → blurred download, profile edit, Artists admin page.

7. **Review and merge** — a core-team member reviews and merges. The change goes live with the next saivd deploy on saivd.io.

---

## Part D — Rules

- Edit only `src/app/artists/**`.
- Never edit `src/lib/**`, `src/app/api/**`, `src/components/**`, `src/utils/**`, `src/middleware.ts`, `supabase/**`, `package.json`, or config files. If a task needs one of these, open a GitHub issue for the core team.
- Never re-implement upload, encryption, watermarking, verification or blur.
- Never commit secrets or `.env*` files.
- No direct pushes to `main`; everything goes through a PR.

---

## Part E — If something goes wrong

| Problem | Fix |
|---|---|
| `npm ci` fails | Check `node -v` (18+); delete `node_modules` and rerun `npm ci` |
| Sign-in lands on `/dashboard`, not `/artists` | Your role isn't `artist` / `artist_admin` yet — ask the core team |
| Page shows API errors locally | Expected for routes that need server secrets; test on the PR preview |
| Push rejected on `main` | Push your branch and open a PR instead |
| PR blocked by CODEOWNERS | A file outside `src/app/artists/` changed — revert it or ask the core team |
| A local "chore: bump app version" commit appeared | You pushed without `SKIP_VERSION_BUMP=1`. Remove it before your next push: `git reset --hard HEAD~1` |

---

## Appendix A — `.cursor/rules/artists-scope.mdc`

```
---
description: Scope and guardrails for SAIVD Artists UI work
globs: []
alwaysApply: true
---

# SAIVD Artists UI — scope

- Only create or edit files under `src/app/artists/**`.
- Do not edit `src/lib/**`, `src/app/api/**`, `src/components/**`, `src/utils/**`,
  `src/middleware.ts`, `supabase/**`, `package.json`, `package-lock.json`, or config files.
  If a change there seems required, stop and say so instead of editing.
- Reuse shared components (`VideoGrid`, `ImageGrid`, upload, `ProfileEditorForm`) for
  upload, encryption, watermarking, verification and blur. Never re-implement these.
- Use `/artists/...` paths for links and redirects inside the artist UI.
- Artist-only variants of a shared component go in `src/app/artists/_components/`, and only
  for presentation; never copy components that contain upload, crypto, watermark or blur logic.
- Styling: Tailwind and the existing `@/components/ui/*` primitives.
```
