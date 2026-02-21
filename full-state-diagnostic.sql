-- ============================================================
-- FULL STATE DIAGNOSTIC — share the output with developer
-- ============================================================

-- ── All auth.users ───────────────────────────────────────────
SELECT
  id,
  email,
  email_confirmed_at IS NOT NULL AS confirmed,
  encrypted_password IS NOT NULL AS has_password,
  created_at
FROM auth.users
ORDER BY created_at;

-- ── All public.users ─────────────────────────────────────────
SELECT
  id,
  name,
  email,
  role,
  created_at
FROM public.users
ORDER BY created_at;

-- ── Cross-check: auth entries with NO matching profile ───────
SELECT a.id, a.email, 'GHOST - no profile' AS status
FROM auth.users a
WHERE NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = a.id)

UNION ALL

-- ── Cross-check: profiles with NO matching auth entry ────────
SELECT u.id, u.email, 'ORPHAN - no auth entry' AS status
FROM public.users u
WHERE NOT EXISTS (SELECT 1 FROM auth.users a WHERE a.id = u.id);
