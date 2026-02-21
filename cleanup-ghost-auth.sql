-- ============================================================
-- Diagnose: why is user creation failing?
-- Run each section separately in Supabase SQL Editor
-- ============================================================

-- ── 1. Check ghost auth entry ────────────────────────────────
SELECT
  id,
  email,
  email_confirmed_at IS NOT NULL AS confirmed,
  encrypted_password IS NOT NULL AS has_password,
  created_at
FROM auth.users
WHERE email = 'khairazizizi@gmail.com';

-- ── 2. Check if public.users profile exists ──────────────────
SELECT id, name, email, role, created_at
FROM public.users
WHERE email = 'khairazizizi@gmail.com';

-- ── 3. Test calling the function manually ────────────────────
-- (only works if logged in as an authenticated user via the app)
-- Run this from Supabase SQL Editor to test server-side:
SELECT provision_new_user(
  'khairazizizi@gmail.com',
  'Azizi',
  'Project Coordinator',
  'TempPass123'
);
