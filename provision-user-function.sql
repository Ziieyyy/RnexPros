-- ============================================================
-- RNEXPRO: provision_new_user() v5 — Full auth.users fields
-- Includes all GoTrue-required fields to prevent login errors
-- Run in: Supabase > SQL Editor
-- ============================================================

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
BEGIN
  -- ── 1. Verify caller role ───────────────────────────────────
  SELECT role INTO v_caller_role
  FROM public.users
  WHERE id = auth.uid()
  LIMIT 1;
  IF v_caller_role IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: your profile was not found';
  END IF;

  -- ── 2. Enforce role creation matrix ────────────────────────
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

  -- ── 3. Validate inputs ─────────────────────────────────────
  IF p_email IS NULL OR trim(p_email) = '' THEN RAISE EXCEPTION 'Email is required'; END IF;
  IF p_name  IS NULL OR trim(p_name)  = '' THEN RAISE EXCEPTION 'Name is required';  END IF;
  IF p_password IS NULL OR length(p_password) < 8 THEN
    RAISE EXCEPTION 'Password must be at least 8 characters';
  END IF;

  -- ── 4. Handle existing auth entries (ghost-aware) ──────────
  SELECT id INTO v_existing_auth_id
  FROM auth.users WHERE email = p_email LIMIT 1;

  IF v_existing_auth_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.users
      WHERE id = v_existing_auth_id
        AND role IS NOT NULL
        AND name IS NOT NULL AND name != ''
    ) THEN
      RAISE EXCEPTION 'A user with email % already exists', p_email;
    END IF;

    -- Ghost: update password + UPSERT profile
    UPDATE auth.users
    SET encrypted_password     = crypt(p_password, gen_salt('bf')),
        email_confirmed_at     = COALESCE(email_confirmed_at, now()),
        raw_user_meta_data     = jsonb_build_object('full_name', p_name, 'role', p_role),
        updated_at             = now()
    WHERE id = v_existing_auth_id;

    INSERT INTO public.users (id, name, email, role, created_by, created_at)
    VALUES (v_existing_auth_id, p_name, p_email, p_role, auth.uid(), now())
    ON CONFLICT (id) DO UPDATE
      SET name       = EXCLUDED.name,
          email      = EXCLUDED.email,
          role       = EXCLUDED.role,
          created_by = EXCLUDED.created_by;

    RETURN json_build_object('success', true, 'user_id', v_existing_auth_id, 'message', 'User created successfully');
  END IF;

  -- ── 5. Create brand new auth user (full GoTrue-required fields) ─
  v_new_user_id := gen_random_uuid();

  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    is_super_admin,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change,
    created_at,
    updated_at
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_new_user_id,
    'authenticated',
    'authenticated',
    p_email,
    crypt(p_password, gen_salt('bf')),
    now(),                              -- pre-confirmed, no email verification
    '{"provider":"email","providers":["email"]}',
    jsonb_build_object('full_name', p_name, 'role', p_role),
    false,
    '', '', '', '',                     -- empty token fields (required by GoTrue)
    now(),
    now()
  );

  -- ── 6. UPSERT profile (safe if trigger pre-inserted a partial row) ─
  INSERT INTO public.users (id, name, email, role, created_by, created_at)
  VALUES (v_new_user_id, p_name, p_email, p_role, auth.uid(), now())
  ON CONFLICT (id) DO UPDATE
    SET name       = EXCLUDED.name,
        email      = EXCLUDED.email,
        role       = EXCLUDED.role,
        created_by = EXCLUDED.created_by;

  RETURN json_build_object('success', true, 'user_id', v_new_user_id, 'message', 'User created successfully');

EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'provision_new_user error (SQLSTATE %): %', SQLSTATE, SQLERRM;
END;
$$;

GRANT EXECUTE ON FUNCTION provision_new_user(TEXT, TEXT, TEXT, TEXT) TO authenticated;

SELECT proname AS function, prosecdef AS security_definer
FROM pg_proc WHERE proname = 'provision_new_user';
