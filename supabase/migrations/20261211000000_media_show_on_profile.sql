-- Opt-in discoverable profile featuring for videos and images.
-- Additive only. Default false = nothing is public until the artist chooses.
--
-- Do NOT apply this to shared/production DBs from the agent. Run locally or via
-- your normal migration path when Andrew approves (see agent report).

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS show_on_profile boolean NOT NULL DEFAULT false;

ALTER TABLE public.images
  ADD COLUMN IF NOT EXISTS show_on_profile boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS videos_user_show_on_profile_idx
  ON public.videos (user_id, show_on_profile)
  WHERE show_on_profile = true;

CREATE INDEX IF NOT EXISTS images_user_show_on_profile_idx
  ON public.images (user_id, show_on_profile)
  WHERE show_on_profile = true;

-- Images previously had no owner UPDATE policy (watermark writes used service role).
-- Owners need UPDATE to flip show_on_profile from the authenticated app client.
DROP POLICY IF EXISTS "Users can update own images" ON public.images;
CREATE POLICY "Users can update own images"
  ON public.images FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

GRANT UPDATE ON public.images TO authenticated;
