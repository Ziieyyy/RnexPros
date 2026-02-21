-- ============================================================
-- RNEXPRO: Fix UUID Mismatch for khairazizi@gmail.com
-- auth.users id ≠ public.users id → login profile lookup fails
-- Run in: Supabase > SQL Editor
-- ============================================================

-- Update public.users to use the correct auth UUID
UPDATE public.users
SET id = '3c078eef-eb2a-4933-b8fb-dbefd6a096c4'   -- ← correct auth.users UUID
WHERE id = '2cc1319a-edc3-4373-bec1-892d2a553719'  -- ← wrong UUID currently in DB
  AND email = 'khairazizi@gmail.com';              -- safety guard

-- Verify the fix — both IDs should now be identical
SELECT
  a.id          AS auth_id,
  u.id          AS profile_id,
  a.id = u.id   AS uuid_match,
  u.name,
  u.role,
  u.email
FROM auth.users a
JOIN public.users u ON u.email = a.email
WHERE a.email = 'khairazizi@gmail.com';
