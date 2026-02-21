-- ============================================================
-- RNEXPRO: Login Diagnostic
-- Run in Supabase > SQL Editor and share the output
-- ============================================================

-- ── Check 1: Does auth.users have the account? ───────────────
SELECT
  id,
  email,
  email_confirmed_at IS NOT NULL AS is_confirmed,
  created_at,
  last_sign_in_at
FROM auth.users
WHERE email = 'khairazizi@gmail.com';


-- ── Check 2: Does public.users have the matching row? ────────
SELECT
  id,
  name,
  email,
  role,
  created_at
FROM public.users
WHERE email = 'khairazizi@gmail.com';


-- ── Check 3: Do the UUIDs match? ─────────────────────────────
-- Both should return the SAME id for login to work
SELECT
  a.id          AS auth_id,
  u.id          AS profile_id,
  a.id = u.id   AS ids_match,
  a.email       AS auth_email,
  u.email       AS profile_email,
  u.role        AS role
FROM auth.users a
FULL OUTER JOIN public.users u ON u.id = a.id
WHERE a.email = 'khairazizi@gmail.com'
   OR u.email = 'khairazizi@gmail.com';


-- ── Check 4: Are there any orphan rows? ──────────────────────
-- public.users rows with no matching auth.users entry
SELECT u.id, u.name, u.email, u.role
FROM public.users u
WHERE NOT EXISTS (
  SELECT 1 FROM auth.users a WHERE a.id = u.id
);
