-- ============================================================
-- RNEXPRO: Diagnose & Fix "Profile Load Failed"
-- Run each section in Supabase > SQL Editor
-- ============================================================

-- ── STEP 1: Check what columns exist in public.users ─────────
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'users'
ORDER BY ordinal_position;


-- ── STEP 2: Check whether RLS is enabled on public.users ─────
SELECT relname AS table_name, relrowsecurity AS rls_enabled
FROM pg_class
WHERE relname = 'users' AND relnamespace = 'public'::regnamespace;


-- ── STEP 3: List existing RLS policies on public.users ────────
SELECT policyname, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'users';


-- ── STEP 4: Verify the test account row exists ───────────────
SELECT id, name, email, role, created_at
FROM public.users
WHERE email = 'khairazizi@gmail.com';


-- ============================================================
-- FIX: Add / replace RLS policies on public.users
-- Run this block to ensure users can read their own profile.
-- Safe to run multiple times.
-- ============================================================

-- Enable RLS (no-op if already enabled)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Drop old conflicting policies (rename if yours are named differently)
DROP POLICY IF EXISTS "Users can view own profile" ON public.users;
DROP POLICY IF EXISTS "Users can view their own profile" ON public.users;
DROP POLICY IF EXISTS "Enable read access for users" ON public.users;
DROP POLICY IF EXISTS "users_select_own" ON public.users;

-- Allow each user to SELECT their own row
CREATE POLICY "users_select_own"
  ON public.users
  FOR SELECT
  USING (auth.uid() = id);

-- Allow each user to UPDATE their own row (needed for profile edits)
DROP POLICY IF EXISTS "users_update_own" ON public.users;
CREATE POLICY "users_update_own"
  ON public.users
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Service role bypass (for admin provisioning scripts)
DROP POLICY IF EXISTS "service_role_all" ON public.users;
CREATE POLICY "service_role_all"
  ON public.users
  FOR ALL
  USING (auth.role() = 'service_role');


-- ── VERIFY: policies are now in place ────────────────────────
SELECT policyname, cmd, qual
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'users'
ORDER BY policyname;
