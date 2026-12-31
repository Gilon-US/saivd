-- Standard-system gallery transfer: creator selects watermarked media, the linked
-- gallery is told media is waiting, and after approval the viewer copies those files.

CREATE TABLE IF NOT EXISTS public.gallery_transfer_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'waiting'
    CHECK (status IN ('waiting', 'copying', 'done', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  finished_at timestamptz
);

CREATE INDEX IF NOT EXISTS gallery_transfer_batches_created_by_idx
  ON public.gallery_transfer_batches (created_by, created_at DESC);

CREATE TABLE IF NOT EXISTS public.gallery_transfer_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES public.gallery_transfer_batches(id) ON DELETE CASCADE,
  video_id uuid REFERENCES public.videos(id) ON DELETE SET NULL,
  image_id uuid REFERENCES public.images(id) ON DELETE SET NULL,
  filename text NOT NULL,
  filesize bigint NOT NULL,
  content_type text NOT NULL,
  storage_key text NOT NULL,
  source_display_aspect double precision,
  title text,
  description text,
  status text NOT NULL DEFAULT 'waiting'
    CHECK (status IN ('waiting', 'copied', 'skipped', 'failed')),
  error text,
  copied_at timestamptz,
  CONSTRAINT gallery_transfer_items_one_asset CHECK (num_nonnulls(video_id, image_id) = 1)
);

CREATE INDEX IF NOT EXISTS gallery_transfer_items_batch_idx
  ON public.gallery_transfer_items (batch_id, status);

ALTER TABLE public.gallery_transfer_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_transfer_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Creators see own gallery transfer batches" ON public.gallery_transfer_batches;
CREATE POLICY "Creators see own gallery transfer batches"
  ON public.gallery_transfer_batches FOR SELECT
  USING (auth.uid() = created_by);

DROP POLICY IF EXISTS "Creators create own gallery transfer batches" ON public.gallery_transfer_batches;
CREATE POLICY "Creators create own gallery transfer batches"
  ON public.gallery_transfer_batches FOR INSERT
  WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "Creators update own gallery transfer batches" ON public.gallery_transfer_batches;
CREATE POLICY "Creators update own gallery transfer batches"
  ON public.gallery_transfer_batches FOR UPDATE
  USING (auth.uid() = created_by);

DROP POLICY IF EXISTS "Creators see own gallery transfer items" ON public.gallery_transfer_items;
CREATE POLICY "Creators see own gallery transfer items"
  ON public.gallery_transfer_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.gallery_transfer_batches b
      WHERE b.id = batch_id AND b.created_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Creators create own gallery transfer items" ON public.gallery_transfer_items;
CREATE POLICY "Creators create own gallery transfer items"
  ON public.gallery_transfer_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.gallery_transfer_batches b
      WHERE b.id = batch_id AND b.created_by = auth.uid()
    )
  );

GRANT SELECT, INSERT, UPDATE ON public.gallery_transfer_batches TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.gallery_transfer_items TO authenticated;
