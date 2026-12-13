-- Optional C2PA inspection + location fields for videos and images (bind / work page).
-- Additive only. Null / omitted = no C2PA detected and location hidden.
--
-- Do NOT apply this to shared/production DBs from the agent. Run locally or via
-- your normal migration path when Andrew approves (see agent report).
-- Preview note: confirm inserts write these columns only when non-empty; without
-- this migration applied locally, confirm still succeeds when provenance is omitted.

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS location_lat double precision;

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS location_lng double precision;

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS location_label text;

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS location_visibility text;

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS location_source text;

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS c2pa_status text;

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS c2pa_issuer text;

ALTER TABLE public.images
  ADD COLUMN IF NOT EXISTS location_lat double precision;

ALTER TABLE public.images
  ADD COLUMN IF NOT EXISTS location_lng double precision;

ALTER TABLE public.images
  ADD COLUMN IF NOT EXISTS location_label text;

ALTER TABLE public.images
  ADD COLUMN IF NOT EXISTS location_visibility text;

ALTER TABLE public.images
  ADD COLUMN IF NOT EXISTS location_source text;

ALTER TABLE public.images
  ADD COLUMN IF NOT EXISTS c2pa_status text;

ALTER TABLE public.images
  ADD COLUMN IF NOT EXISTS c2pa_issuer text;
