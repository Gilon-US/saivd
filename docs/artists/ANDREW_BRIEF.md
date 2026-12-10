# SAIVD Artists — Brief for Andrew

## What you're building
The artist area of SAIVD at saivd.io/artists: its own look and feel, plus artist-specific screens. Artists sign in on saivd.io like everyone else; their role (`artist` or `artist_admin`) sends them to `/artists`.

## Your role
You are the **artist admin**. In the app, **Artists** (`/artists/users`) lets you grant or remove the `artist` role for registered users.

## Where you work

- Repo: `Gilon-US/saivd` (Write access).
- Your folder: `src/app/artists/**`. It already contains working copies of the creator pages (videos, images, upload, profile) and the Artists admin page.
- Everything else (`src/lib`, `src/app/api`, `src/components`, `src/utils`, `supabase`, middleware, config) belongs to the core team.

## The one rule
Upload, encryption, watermarking, verification and blur already exist and are shared. You use them through the shared components and APIs; you do not re-implement or change them. That is what keeps every core update flowing to artists automatically. If a task seems to need a change outside your folder, raise it with the core team.

If you need artist-only behaviour from a shared component, wrap it or pass props first. Copy a component into `src/app/artists/_components/` only as a last resort, and never one that contains upload, crypto, watermark or blur logic.

## How you ship
Feature branch → PR into `main` → Netlify preview → core-team review → merge. CODEOWNERS enforces review on anything outside your folder.

## Getting started

1. Register on saivd.io; the core team makes you `artist_admin`.
2. Clone `Gilon-US/saivd`, `npm install`, add the `.env.local` you receive separately, `npm run dev`.
3. Sign in — you land on `/artists/videos`.

## Done looks like

1. `/artists` in your own design; creators see no change.
2. Artists upload, manage and download (including blurred copies) through the existing flows.
3. You can manage who has the `artist` role.
4. Your PRs touch only `src/app/artists/**`.
