-- Mark creator videos whose uploaded original object has been deleted after processing.
-- original_url stays NOT NULL and keeps the historical key.

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS original_purged_at TIMESTAMPTZ;

COMMENT ON COLUMN public.videos.original_purged_at IS
  'When set, the uploaded original object was deleted after normalize and watermark completed.';
