-- ============================================================
-- Fix the broken khairazizizi@gmail.com auth entry
-- (missing GoTrue fields → "Database error querying schema")
-- Run in: Supabase > SQL Editor
-- ============================================================

-- Step 1: Delete the broken auth entry and its profile
DELETE FROM public.users WHERE email = 'khairazizizi@gmail.com';
DELETE FROM auth.users   WHERE email = 'khairazizizi@gmail.com';

-- Step 2: Recreate cleanly with ALL required GoTrue fields
INSERT INTO auth.users (
  instance_id, id, aud, role, email,
  encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data,
  is_super_admin,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  created_at, updated_at
) VALUES (
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated',
  'authenticated',
  'khairazizizi@gmail.com',
  crypt('123123123', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{"full_name":"Azizi","role":"Project Coordinator"}',
  false,
  '', '', '', '',
  now(), now()
)
RETURNING id;

-- Step 3: Create the public.users profile (trigger may also create one)
-- Use UPSERT to be safe
INSERT INTO public.users (id, name, email, role, created_at)
SELECT id, 'Azizi', 'khairazizizi@gmail.com', 'Project Coordinator', now()
FROM auth.users WHERE email = 'khairazizizi@gmail.com'
ON CONFLICT (id) DO UPDATE
  SET name  = 'Azizi',
      email = 'khairazizizi@gmail.com',
      role  = 'Project Coordinator';

-- Step 4: Verify both rows
SELECT a.id, a.email, u.name, u.role,
       a.email_confirmed_at IS NOT NULL AS confirmed,
       a.encrypted_password IS NOT NULL AS has_password
FROM auth.users a
JOIN public.users u ON u.id = a.id
WHERE a.email = 'khairazizizi@gmail.com';
