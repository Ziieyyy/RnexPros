-- ============================================================
-- RNEXPRO: Fix RLS Recursion — URGENT LOGIN FIX (v2)
-- Self-contained. Run this ONLY. No other migrations needed first.
-- Supabase SQL Editor → Paste all → Run
-- ============================================================

-- ── 1. Ensure created_by column exists (safe if already added) ─
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS created_by UUID;

-- ── 1b. Clean up ghost rows (rows with no email whose auth email is already taken) ─
-- These are orphan rows caused by earlier failed account creation attempts.
DELETE FROM public.users u
WHERE (u.email IS NULL OR u.email = '')
  AND EXISTS (
    SELECT 1 FROM auth.users a
    WHERE a.id = u.id
      AND EXISTS (
        SELECT 1 FROM public.users u2
        WHERE u2.email = a.email AND u2.id != u.id
      )
  );

-- ── 1c. Backfill email safely (skip if email already taken by another row) ─
UPDATE public.users u
SET email = a.email
FROM auth.users a
WHERE u.id = a.id
  AND (u.email IS NULL OR u.email = '')
  AND NOT EXISTS (
    SELECT 1 FROM public.users u2
    WHERE u2.email = a.email
      AND u2.id != u.id
  );

-- ── 2. Drop ALL existing policies (clean slate) ───────────────
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'users'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.users', pol.policyname);
  END LOOP;
END $$;

-- ── 3. Re-enable RLS (no-op if already on) ───────────────────
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- ── 4. Simple, safe SELECT policy — NO subquery, NO recursion ─
CREATE POLICY "users_select_own"
  ON public.users
  FOR SELECT
  USING (auth.uid() = id);

-- ── 5. UPDATE own row only ────────────────────────────────────
CREATE POLICY "users_update_own"
  ON public.users
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ── 6. INSERT: only service_role (Edge Function) ─────────────
CREATE POLICY "users_insert_service_only"
  ON public.users
  FOR INSERT
  WITH CHECK (auth.role() = 'service_role');

-- ── 7. SECURITY DEFINER function for admin user listing ───────
-- Runs as DB owner → bypasses RLS safely
-- Role check is INSIDE the function, so no recursion possible
DROP FUNCTION IF EXISTS get_all_users_for_admin();

CREATE OR REPLACE FUNCTION get_all_users_for_admin()
RETURNS TABLE (
  id          UUID,
  name        VARCHAR,
  email       TEXT,
  role        VARCHAR,
  created_at  TIMESTAMPTZ,
  created_by  UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role VARCHAR;
BEGIN
  -- Get caller's role directly (no RLS since we're SECURITY DEFINER)
  SELECT u.role INTO caller_role
  FROM public.users u
  WHERE u.id = auth.uid()
  LIMIT 1;

  IF caller_role IS NULL THEN
    RAISE EXCEPTION 'Caller not found in users table';
  END IF;

  IF caller_role NOT IN ('Main-Contractor', 'Project Coordinator') THEN
    RAISE EXCEPTION 'Unauthorized: role % cannot list all users', caller_role;
  END IF;

  RETURN QUERY
    SELECT
      u.id,
      u.name,
      u.email,
      u.role,
      u.created_at,
      u.created_by
    FROM public.users u
    ORDER BY u.created_at DESC;
END;
$$;

-- Allow authenticated users to call it (role check is inside the function)
GRANT EXECUTE ON FUNCTION get_all_users_for_admin() TO authenticated;

-- ── 8. Verify everything is correct ──────────────────────────
SELECT
  policyname,
  cmd,
  qual
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'users'
ORDER BY cmd, policyname;
