BEGIN;

-- A. Signup trigger keeps working without PUBLIC INSERT.
--    Body unchanged; it now runs with its owner's (postgres) rights.
ALTER FUNCTION public.handle_new_user() SECURITY DEFINER;
ALTER FUNCTION public.handle_new_user() SET search_path = public;

-- B. Remove all table-wide access for browser roles AND for PUBLIC.
REVOKE ALL ON public.profiles FROM PUBLIC, anon, authenticated;

-- C. Public read: profile fields only (no email, no rsa_private, no role).
GRANT SELECT (id, numeric_user_id, display_name, avatar_url, photo, logo, bio,
              twitter_url, instagram_url, facebook_url, youtube_url, tiktok_url,
              website_url, qr_overlay_position, rsa_public, created_at, updated_at)
  ON public.profiles TO anon, authenticated;

-- D. Signed-in users may read role (middleware, login redirect, auth gates).
GRANT SELECT (role) ON public.profiles TO authenticated;

-- E. Users and staff may edit display fields only.
GRANT UPDATE (display_name, avatar_url, photo, logo, bio, twitter_url, instagram_url,
              facebook_url, youtube_url, tiktok_url, website_url, qr_overlay_position, updated_at)
  ON public.profiles TO authenticated;

-- F. Staff check: bootstrap account by login email (JWT), never profiles.email.
CREATE OR REPLACE FUNCTION public.is_current_user_staff()
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
  SELECT lower(coalesce(auth.jwt()->>'email', '')) = 'elon@saivd.io'
      OR EXISTS (SELECT 1 FROM public.profiles
                 WHERE id = auth.uid() AND role IN ('admin', 'superuser', 'artist_admin'));
$$;

-- G. set_user_role: live definition, with the caller email taken from the JWT.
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
