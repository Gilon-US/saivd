-- Live creator database snapshot for Step 2 rollback.
-- Project: qdeskgftcyeqihwnbipf
-- Read-only capture. Do not apply this file as a migration.

-- handle_new_user
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (NEW.id, NEW.email, split_part(NEW.email, '@', 1));
  RETURN NEW;
END;
$function$;

-- is_current_user_staff
CREATE OR REPLACE FUNCTION public.is_current_user_staff()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND (
        role IN ('admin', 'superuser', 'artist_admin')
        OR lower(trim(email)) = lower(trim('elon@saivd.io'))
      )
  );
$function$;

-- set_user_role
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

-- grants: grantee, grantor, privilege_type
-- PUBLIC	postgres	INSERT
-- PUBLIC	postgres	SELECT
-- anon	postgres	DELETE
-- anon	postgres	INSERT
-- anon	postgres	REFERENCES
-- anon	postgres	SELECT
-- anon	postgres	TRIGGER
-- anon	postgres	TRUNCATE
-- anon	postgres	UPDATE
-- authenticated	postgres	DELETE
-- authenticated	postgres	INSERT
-- authenticated	postgres	REFERENCES
-- authenticated	postgres	SELECT
-- authenticated	postgres	TRIGGER
-- authenticated	postgres	TRUNCATE
-- authenticated	postgres	UPDATE
-- postgres	postgres	DELETE
-- postgres	postgres	INSERT
-- postgres	postgres	REFERENCES
-- postgres	postgres	SELECT
-- postgres	postgres	TRIGGER
-- postgres	postgres	TRUNCATE
-- postgres	postgres	UPDATE
-- service_role	postgres	DELETE
-- service_role	postgres	INSERT
-- service_role	postgres	REFERENCES
-- service_role	postgres	SELECT
-- service_role	postgres	TRIGGER
-- service_role	postgres	TRUNCATE
-- service_role	postgres	UPDATE

-- columns
-- id
-- email
-- display_name
-- avatar_url
-- bio
-- created_at
-- updated_at
-- photo
-- twitter_url
-- instagram_url
-- facebook_url
-- youtube_url
-- tiktok_url
-- website_url
-- rsa_public
-- rsa_private
-- numeric_user_id
-- role
-- qr_overlay_position
-- logo

-- owner
-- postgres
