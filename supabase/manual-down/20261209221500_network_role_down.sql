-- Rollback for 20261209221500_network_role.sql.
-- Do not run this unless explicitly asked.
-- Stops if any profile already uses network.

BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.profiles WHERE role = 'network'
  ) THEN
    RAISE EXCEPTION 'rollback stopped: network role is in use';
  END IF;
END $$;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('user', 'admin', 'superuser', 'artist', 'artist_admin'));

COMMENT ON COLUMN public.profiles.role IS
  'Application-level role: user, admin, superuser, artist, or artist_admin';

CREATE OR REPLACE FUNCTION public.set_user_role(new_role text, target_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

  caller_email := lower(coalesce(auth.jwt()->>'email', ''));
  SELECT p.role INTO caller_role FROM public.profiles p WHERE p.id = auth.uid();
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

    IF new_role = 'admin' AND current_target_role IS DISTINCT FROM 'admin' THEN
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
END $function$;

REVOKE ALL ON FUNCTION public.set_user_role(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_user_role(text, uuid) TO authenticated;

COMMIT;
