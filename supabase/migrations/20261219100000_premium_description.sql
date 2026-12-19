-- Creator app: premium plan and media description. Additive only.
-- Do not apply to a hosted database until Elon asks.
BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS plan_ends_at timestamptz;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_plan_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_plan_check
  CHECK (plan = 'standard' OR (plan = 'premium' AND plan_ends_at IS NOT NULL));
COMMENT ON COLUMN public.profiles.plan IS 'standard or premium. Separate from role. Set only by staff through the server.';

-- Signed-in users may read the plan. Nobody may write it from a browser: no UPDATE grant is given.
GRANT SELECT (plan, plan_ends_at) ON public.profiles TO authenticated;

ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.images ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.videos DROP CONSTRAINT IF EXISTS videos_description_length;
ALTER TABLE public.videos ADD CONSTRAINT videos_description_length CHECK (char_length(description) <= 2000) NOT VALID;
ALTER TABLE public.images DROP CONSTRAINT IF EXISTS images_description_length;
ALTER TABLE public.images ADD CONSTRAINT images_description_length CHECK (char_length(description) <= 2000) NOT VALID;

COMMIT;
