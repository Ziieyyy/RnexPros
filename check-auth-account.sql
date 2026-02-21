-- ============================================================
-- RNEXPRO: Auth Account Verification
-- Run in Supabase > SQL Editor
-- ============================================================

-- Check auth user + UUID match in ONE query
SELECT
  a.id                                      AS auth_id,
  u.id                                      AS profile_id,
  a.id = u.id                               AS uuid_match,
  a.email                                   AS auth_email,
  a.email_confirmed_at IS NOT NULL          AS email_confirmed,
  a.encrypted_password IS NOT NULL          AS has_password,
  a.last_sign_in_at                         AS last_login,
  u.role                                    AS role
FROM auth.users a
FULL OUTER JOIN public.users u
  ON u.email = a.email
WHERE a.email = 'khairazizi@gmail.com'
   OR u.email = 'khairazizi@gmail.com';
