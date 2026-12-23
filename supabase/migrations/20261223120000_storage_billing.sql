-- Creator storage billing. Additive only.
-- Do not apply to a hosted database until Elon asks.
BEGIN;

CREATE TABLE IF NOT EXISTS public.billing_plans (
  id text PRIMARY KEY,
  name text NOT NULL,
  storage_bytes bigint NOT NULL,
  monthly_usd numeric(10,2) NOT NULL DEFAULT 0,
  stripe_price_id text,
  checkout_enabled boolean NOT NULL DEFAULT false,
  contact_only boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.billing_plans (id, name, storage_bytes, monthly_usd, checkout_enabled, contact_only, sort_order)
VALUES
  ('free', 'Free', 524288000, 0, false, false, 1),
  ('base', 'Base', 5368709120, 9.99, true, false, 2),
  ('standard', 'Standard', 107374182400, 199.00, true, false, 3),
  ('enterprise', 'Enterprise', 1099511627776, 0, false, true, 4)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.billing_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS billing_plans_public_read ON public.billing_plans;
CREATE POLICY billing_plans_public_read ON public.billing_plans
  FOR SELECT USING (active = true);
GRANT SELECT ON public.billing_plans TO anon, authenticated;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS storage_plan text NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS storage_plan_source text NOT NULL DEFAULT 'default',
  ADD COLUMN IF NOT EXISTS storage_cap_bytes bigint,
  ADD COLUMN IF NOT EXISTS pending_storage_plan text,
  ADD COLUMN IF NOT EXISTS stripe_customer_id text,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id text,
  ADD COLUMN IF NOT EXISTS subscription_status text,
  ADD COLUMN IF NOT EXISTS subscription_period_end timestamptz,
  ADD COLUMN IF NOT EXISTS subscription_last_checked_at timestamptz;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_storage_plan_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_storage_plan_check
  CHECK (storage_plan IN ('free', 'base', 'standard', 'enterprise'));

GRANT SELECT (
  storage_plan, storage_plan_source, storage_cap_bytes, pending_storage_plan,
  stripe_customer_id, subscription_status, subscription_period_end
) ON public.profiles TO authenticated;

CREATE TABLE IF NOT EXISTS public.billing_events (
  stripe_event_id text PRIMARY KEY,
  event_type text,
  payload_json jsonb,
  outcome text,
  matched_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.billing_unmatched_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stripe_event_id text,
  event_type text,
  stripe_customer_id text,
  stripe_subscription_id text,
  customer_email text,
  payload_json jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_by_user_id uuid,
  resolution_note text
);

ALTER TABLE public.billing_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_unmatched_events ENABLE ROW LEVEL SECURITY;

UPDATE public.profiles SET storage_plan = 'enterprise', storage_plan_source = 'staff'
WHERE role = 'network' AND storage_plan = 'free';

COMMIT;
