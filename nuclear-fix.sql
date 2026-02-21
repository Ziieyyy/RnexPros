-- ============================================================
-- RNEXPRO: Nuclear Fix — Clean ghosts + Deploy v3 function
-- Run the ENTIRE file at once in Supabase > SQL Editor
-- ============================================================

-- ── STEP 1: Show all ghost auth entries before deleting ──────
SELECT a.id, a.email, 'WILL BE DELETED (ghost)' AS action
FROM auth.users a
WHERE NOT EXISTS (
  SELECT 1 FROM public.users u WHERE u.id = a.id
);

-- ── STEP 2: Delete ALL ghost auth entries ────────────────────
DELETE FROM auth.users
WHERE NOT EXISTS (
  SELECT 1 FROM public.users u WHERE u.id = auth.users.id
);

-- ── STEP 3: Confirm ghost cleanup ────────────────────────────
SELECT COUNT(*) AS remaining_ghosts
FROM auth.users a
WHERE NOT EXISTS (
  SELECT 1 FROM public.users u WHERE u.id = a.id
);

-- ── STEP 4: Deploy provision_new_user v3 ─────────────────────
DROP FUNCTION IF EXISTS provision_new_user(TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION provision_new_user(
  p_email    TEXT,
  p_name     TEXT,
  p_role     TEXT,
  p_password TEXT
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_caller_role       TEXT;
  v_allowed_roles     TEXT[];
  v_new_user_id       UUID;
  v_existing_auth_id  UUID;
  v_profile_exists    BOOLEAN;
BEGIN
  -- 1. Verify caller role
  SELECT role INTO v_caller_role
  FROM public.users
  WHERE id = auth.uid()
  LIMIT 1;
  IF v_caller_role IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: your profile was not found';
  END IF;

  -- 2. Enforce role creation matrix
  IF v_caller_role = 'Main-Contractor' THEN
    v_allowed_roles := ARRAY['Main-Contractor', 'Project Coordinator', 'Sub-Contractor', 'Client'];
  ELSIF v_caller_role = 'Project Coordinator' THEN
    v_allowed_roles := ARRAY['Sub-Contractor', 'Client'];
  ELSE
    RAISE EXCEPTION 'Unauthorized: % role cannot create users', v_caller_role;
  END IF;
  IF NOT (p_role = ANY(v_allowed_roles)) THEN
    RAISE EXCEPTION 'Unauthorized: you cannot create % accounts', p_role;
  END IF;

  -- 3. Validate inputs
  IF p_email IS NULL OR trim(p_email) = '' THEN RAISE EXCEPTION 'Email is required'; END IF;
  IF p_name  IS NULL OR trim(p_name)  = '' THEN RAISE EXCEPTION 'Name is required';  END IF;
  IF p_password IS NULL OR length(p_password) < 8 THEN
    RAISE EXCEPTION 'Password must be at least 8 characters';
  END IF;

  -- 4. Check for existing auth entry (ghost-aware)
  SELECT id INTO v_existing_auth_id
  FROM auth.users WHERE email = p_email LIMIT 1;

  IF v_existing_auth_id IS NOT NULL THEN
    SELECT EXISTS(SELECT 1 FROM public.users WHERE id = v_existing_auth_id)
    INTO v_profile_exists;

    IF v_profile_exists THEN
      -- Both auth + profile exist → true duplicate
      RAISE EXCEPTION 'A user with email % already exists', p_email;
    END IF;

    -- Ghost: auth exists but no profile → update password + create profile
    UPDATE auth.users
    SET encrypted_password = crypt(p_password, gen_salt('bf')),
        email_confirmed_at = COALESCE(email_confirmed_at, now()),
        updated_at         = now()
    WHERE id = v_existing_auth_id;

    INSERT INTO public.users (id, name, email, role, created_by, created_at)
    VALUES (v_existing_auth_id, p_name, p_email, p_role, auth.uid(), now());

    RETURN json_build_object('success', true, 'user_id', v_existing_auth_id, 'message', 'User created successfully');
  END IF;

  -- 5. Create brand new auth user
  v_new_user_id := gen_random_uuid();

  INSERT INTO auth.users (
    id, instance_id, email, encrypted_password, email_confirmed_at,
    raw_user_meta_data, raw_app_meta_data, role, aud, created_at, updated_at
  ) VALUES (
    v_new_user_id,
    '00000000-0000-0000-0000-000000000000',
    p_email,
    crypt(p_password, gen_salt('bf')),
    now(),
    jsonb_build_object('full_name', p_name, 'role', p_role),
    '{"provider":"email","providers":["email"]}'::jsonb,
    'authenticated', 'authenticated', now(), now()
  );

  -- 6. Create public.users profile
  INSERT INTO public.users (id, name, email, role, created_by, created_at)
  VALUES (v_new_user_id, p_name, p_email, p_role, auth.uid(), now());

  RETURN json_build_object('success', true, 'user_id', v_new_user_id, 'message', 'User created successfully');

EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'A user with email % already exists', p_email;
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Error (SQLSTATE %): %', SQLSTATE, SQLERRM;
END;
$$;

GRANT EXECUTE ON FUNCTION provision_new_user(TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- ── STEP 5: Verify deployment ─────────────────────────────────
SELECT proname AS function, prosecdef AS security_definer FROM pg_proc WHERE proname = 'provision_new_user';
SELECT id, email FROM auth.users ORDER BY created_at;
