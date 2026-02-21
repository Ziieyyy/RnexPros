-- ============================================================
-- RNEXPRO: Provision Admin Account
-- Creates auth user + public.users profile in one transaction.
-- Run this in: Supabase > SQL Editor
-- ============================================================

DO $$
DECLARE
  new_user_id UUID;
BEGIN

  -- ── Step 1: Create the Supabase auth user ──────────────────
  -- Check if the email already exists to prevent duplicate errors
  IF EXISTS (SELECT 1 FROM auth.users WHERE email = 'khairazizi@gmail.com') THEN
    RAISE NOTICE 'Auth user khairazizi@gmail.com already exists — skipping auth insert.';
    SELECT id INTO new_user_id FROM auth.users WHERE email = 'khairazizi@gmail.com';
  ELSE
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,   -- pre-confirmed: no email verification needed
      created_at,
      updated_at,
      raw_app_meta_data,
      raw_user_meta_data,
      is_super_admin,
      confirmation_token,
      recovery_token,
      email_change_token_new,
      email_change
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      gen_random_uuid(),
      'authenticated',
      'authenticated',
      'khairazizi@gmail.com',
      crypt('123123123', gen_salt('bf')),  -- bcrypt-hashed password
      now(),
      now(),
      now(),
      '{"provider":"email","providers":["email"]}',
      '{"full_name":"Khair Azizi","role":"Main-Contractor"}',
      false,
      '', '', '', ''
    )
    RETURNING id INTO new_user_id;

    RAISE NOTICE 'Auth user created with id: %', new_user_id;
  END IF;

  -- ── Step 2: Create the public.users profile row ────────────
  IF EXISTS (SELECT 1 FROM public.users WHERE id = new_user_id) THEN
    RAISE NOTICE 'public.users profile already exists — skipping profile insert.';
  ELSE
    INSERT INTO public.users (id, name, email, role, created_at)
    VALUES (
      new_user_id,
      'Khair Azizi',
      'khairazizi@gmail.com',
      'Main-Contractor',
      now()
    );

    RAISE NOTICE 'public.users profile created for Main-Contractor: Khair Azizi';
  END IF;

END $$;

-- ── Verify: confirm both rows exist ──────────────────────────
SELECT
  a.id,
  a.email,
  a.email_confirmed_at IS NOT NULL AS email_confirmed,
  u.name,
  u.role,
  u.created_at
FROM auth.users a
JOIN public.users u ON u.id = a.id
WHERE a.email = 'khairazizi@gmail.com';
