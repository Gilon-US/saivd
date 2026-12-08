-- Not authoritative: live state may differ; see supabase/migrations/.
-- ============================================================
-- SAIVD Settings / Admin migrations — apply once in Supabase SQL Editor
-- Project: qdeskgftcyeqihwnbipf
-- Generated: 2026-05-03
-- ============================================================

-- ── 1. profiles: allow superuser, artist, and artist_admin role values ──
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('user', 'admin', 'superuser', 'artist', 'artist_admin'));

COMMENT ON COLUMN public.profiles.role IS
  'Application-level role: user, admin, superuser, artist, or artist_admin';

-- ── 2. profiles: staff RLS policies ──────────────────────────
DROP POLICY IF EXISTS "Users can view profiles (self or admin)" ON public.profiles;
DROP POLICY IF EXISTS "Users can view profiles (self or staff)" ON public.profiles;
CREATE POLICY "Users can view profiles (self or staff)"
  ON public.profiles
  FOR SELECT
  USING (
    auth.uid() = id
    OR EXISTS (
      SELECT 1 FROM public.profiles p_staff
      WHERE p_staff.id = auth.uid()
        AND p_staff.role IN ('admin', 'superuser', 'artist_admin')
    )
  );

DROP POLICY IF EXISTS "Users can update profiles (self or admin)" ON public.profiles;
DROP POLICY IF EXISTS "Users can update profiles (self or staff)" ON public.profiles;
CREATE POLICY "Users can update profiles (self or staff)"
  ON public.profiles
  FOR UPDATE
  USING (
    auth.uid() = id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('admin', 'superuser', 'artist_admin')
    )
  );

-- ── 3. profiles: block direct role column updates via authenticated ───
REVOKE UPDATE (role) ON public.profiles FROM authenticated, anon;

-- ── 4. guard trigger: allow service_role to update role column ────────
CREATE OR REPLACE FUNCTION public.guard_profile_role_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  jwt_role text;
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    jwt_role := coalesce(nullif(trim(current_setting('request.jwt.claim.role', true)), ''), '');
    IF current_user IN ('postgres', 'supabase_admin', 'service_role')
       OR jwt_role = 'service_role' THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'role changes must go through the admin API';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_guard_role_change ON public.profiles;
CREATE TRIGGER profiles_guard_role_change
  BEFORE UPDATE OF role ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_role_change();

-- ── 5. admin_audit_log table ─────────────────────────────────
CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id          BIGSERIAL PRIMARY KEY,
  actor_id    UUID        NOT NULL REFERENCES auth.users (id),
  action      TEXT        NOT NULL,
  target_id   UUID,
  "before"    JSONB,
  "after"     JSONB,
  ip          TEXT,
  user_agent  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS admin_audit_log_actor_idx  ON public.admin_audit_log (actor_id,  created_at DESC);
CREATE INDEX IF NOT EXISTS admin_audit_log_target_idx ON public.admin_audit_log (target_id, created_at DESC);

ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

-- Staff can read audit log (role-based; bootstrap email sees it via app-level isStaffProfile)
DROP POLICY IF EXISTS "Staff can read audit log" ON public.admin_audit_log;
CREATE POLICY "Staff can read audit log"
  ON public.admin_audit_log
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('admin', 'superuser', 'artist_admin')
    )
    OR (SELECT lower(trim(email)) FROM public.profiles WHERE id = auth.uid()) = lower(trim('elon@saivd.io'))
  );

-- Service role can write audit rows (direct INSERT from Next.js API)
DROP POLICY IF EXISTS "Service role inserts audit log" ON public.admin_audit_log;
CREATE POLICY "Service role inserts audit log"
  ON public.admin_audit_log
  FOR INSERT
  TO service_role
  WITH CHECK (true);

GRANT SELECT ON public.admin_audit_log TO authenticated;
GRANT INSERT ON public.admin_audit_log TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.admin_audit_log_id_seq TO service_role;

COMMENT ON TABLE public.admin_audit_log IS 'Staff actions: role changes, profile edits, etc.';

-- ── 6. Clean up any leftover append_admin_audit RPC overloads ────────
DROP FUNCTION IF EXISTS public.append_admin_audit(jsonb);
DROP FUNCTION IF EXISTS public.append_admin_audit(text, uuid, jsonb, jsonb, text, uuid, text);

-- ── 7. Clean up leftover set_user_role RPC overloads ──
DROP FUNCTION IF EXISTS public.set_user_role(uuid, text);
DROP FUNCTION IF EXISTS public.set_user_role(text, uuid);

-- ── 8. set_user_role: admin and artist_admin share staff rules ─
-- artist_admin has the same role-change powers as admin.
-- Mirrors src/lib/server-user-role.ts and migrations/20261207143000_artist_admin_staff.sql.
CREATE OR REPLACE FUNCTION public.set_user_role(new_role text, target_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text;
  caller_email text;
  current_target_role text;
  target_email text;
  admin_count int;
  is_privileged boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('saivd_admin_cap'));

  IF new_role NOT IN ('user', 'admin', 'superuser', 'artist', 'artist_admin') THEN
    RAISE EXCEPTION 'invalid role %', new_role;
  END IF;

  SELECT p.role, p.email INTO caller_role, caller_email FROM public.profiles p WHERE p.id = auth.uid();
  is_privileged :=
    caller_role IS NOT DISTINCT FROM 'superuser'
    OR (caller_email IS NOT NULL AND lower(trim(caller_email)) = lower(trim('elon@saivd.io')));

  SELECT role, email INTO current_target_role, target_email FROM public.profiles WHERE id = target_id;
  IF current_target_role IS NULL THEN
    RAISE EXCEPTION 'target user not found';
  END IF;

  IF target_email IS NOT NULL AND lower(trim(target_email)) = lower(trim('elon@saivd.io')) THEN
    RAISE EXCEPTION 'cannot change this account';
  END IF;

  IF NOT is_privileged THEN
    IF caller_role IS DISTINCT FROM 'admin' AND caller_role IS DISTINCT FROM 'artist_admin' THEN
      RAISE EXCEPTION 'only superuser can change roles';
    END IF;
    IF target_id = auth.uid() THEN
      RAISE EXCEPTION 'cannot change own role';
    END IF;
    IF current_target_role = 'superuser' THEN
      RAISE EXCEPTION 'cannot change a superuser';
    END IF;
    IF new_role NOT IN ('user', 'artist', 'artist_admin', 'admin') THEN
      RAISE EXCEPTION 'cannot assign superuser';
    END IF;
    IF new_role = 'admin' AND current_target_role IS DISTINCT FROM 'admin' THEN
      SELECT COUNT(*) INTO admin_count FROM public.profiles WHERE role = 'admin';
      IF admin_count >= 3 THEN
        RAISE EXCEPTION 'admin cap reached (3)';
      END IF;
    END IF;
  ELSE
    IF target_id = auth.uid() AND new_role <> 'superuser' THEN
      RAISE EXCEPTION 'superuser cannot demote themselves';
    END IF;

    IF new_role = 'superuser' AND target_id <> auth.uid() THEN
      RAISE EXCEPTION 'cannot create a second superuser';
    END IF;

    IF new_role = 'admin' AND current_target_role <> 'admin' THEN
      SELECT COUNT(*) INTO admin_count FROM public.profiles WHERE role = 'admin';
      IF admin_count >= 3 THEN
        RAISE EXCEPTION 'admin cap reached (3)';
      END IF;
    END IF;
  END IF;

  UPDATE public.profiles
     SET role = new_role, updated_at = NOW()
   WHERE id = target_id;

  INSERT INTO public.admin_audit_log (actor_id, action, target_id, "before", "after")
  VALUES (
    auth.uid(),
    'set_user_role',
    target_id,
    jsonb_build_object('role', current_target_role),
    jsonb_build_object('role', new_role)
  );
END $$;

REVOKE ALL ON FUNCTION public.set_user_role(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_user_role(text, uuid) TO authenticated;
