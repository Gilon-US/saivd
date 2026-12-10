# SAIVD Artists — Human Action Items Before Kickoff

Model: artist UI inside the `saivd` repo under `/artists`, selected by role (`artist`, `artist_admin`). No new repo, no new domain.

Step 1 code is on branch `feature/artists-role-ui` (uncommitted working changes).

## Decisions still open

1. Andrew's test backend: production Supabase/Wasabi, or a staging project.

## Code and database

2. Review the changes on `feature/artists-role-ui`, commit, open a PR, merge to `main`.
3. Apply `supabase/migrations/20261207120000_artist_roles.sql` to the shared Supabase (staging first, if one exists).
4. Verify in the live database that `videos` and `images` RLS is owner-only (`auth.uid() = user_id`). The migration files say so; the live database has not been checked.
5. After deploy, smoke test:
   - creator login still lands on `/dashboard/videos`;
   - an `artist` login lands on `/artists/videos` and is redirected away from `/dashboard/*`;
   - `artist_admin` sees **Artists** in the nav and can grant/remove `artist`;
   - a plain `artist` cannot open `/artists/users`;
   - upload → watermark → blurred download works from `/artists`.

## Andrew's role and access

6. Andrew registers on saivd.io (gets role `user`).
7. Superuser: Settings → Users → **Make Artist Admin** on Andrew's account.
8. Sign contract / NDA with IP assignment; get Andrew's GitHub username.
9. Add Andrew to `Gilon-US/saivd` as collaborator with Write.
10. Branch protection on `main`: require PR + 1 core-team review; block force-push and direct push. (Unverified: branch protection on private repos may require a paid GitHub plan — check the org plan.)
11. Add `.github/CODEOWNERS`: Andrew owns `src/app/artists/**`; core team owns everything else, so any change outside `/artists` needs core-team review.
12. Confirm Netlify deploy previews run on PRs for `saivd`.
13. Deliver `.env.local` to Andrew out-of-band (e.g. 1Password) for local runs.

## Design input

14. Give Andrew the artist UI design brief: branding, assets, tone, required content.
