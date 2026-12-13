-- Optional human title and caption for videos and images (bind / register details).
-- Additive only. Null = fall back to filename in the UI.
--
-- Do NOT apply this to shared/production DBs from the agent. Run locally or via
-- your normal migration path when Andrew approves (see agent report).
-- Preview note: confirm inserts write these columns; without this migration applied
-- locally, confirm will fail with a database_error when title/caption are sent.

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS title text;

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS caption text;

ALTER TABLE public.images
  ADD COLUMN IF NOT EXISTS title text;

ALTER TABLE public.images
  ADD COLUMN IF NOT EXISTS caption text;
