-- ============================================================
-- RNEXPRO: User Management Schema Update
-- Adds created_by column + enforces admin-only insert policy
-- Run in: Supabase > SQL Editor
-- ============================================================

-- 1. Add created_by column for audit trail
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- 2. RLS: Only service_role (Edge Function) can INSERT users
--    Logged-in users cannot self-insert into public.users
DROP POLICY IF EXISTS "users_insert_service_only" ON public.users;
CREATE POLICY "users_insert_service_only"
  ON public.users
  FOR INSERT
  WITH CHECK (auth.role() = 'service_role');

-- 3. Main-Contractors can SELECT all users (for user management page)
DROP POLICY IF EXISTS "users_select_admin" ON public.users;
CREATE POLICY "users_select_admin"
  ON public.users
  FOR SELECT
  USING (
    auth.uid() = id   -- own profile
    OR
    EXISTS (           -- OR caller is Main-Contractor
      SELECT 1 FROM public.users
      WHERE id = auth.uid() AND role = 'Main-Contractor'
    )
    OR
    EXISTS (           -- OR caller is Project Coordinator
      SELECT 1 FROM public.users
      WHERE id = auth.uid() AND role = 'Project Coordinator'
    )
  );

-- 4. Only Main-Contractors can UPDATE any user's role
--    Regular users can only update their own row
DROP POLICY IF EXISTS "users_update_own" ON public.users;
DROP POLICY IF EXISTS "users_update_admin" ON public.users;

CREATE POLICY "users_update_admin"
  ON public.users
  FOR UPDATE
  USING (
    auth.uid() = id   -- own profile
    OR
    EXISTS (
      SELECT 1 FROM public.users
      WHERE id = auth.uid() AND role = 'Main-Contractor'
    )
  )
  WITH CHECK (
    auth.uid() = id
    OR
    EXISTS (
      SELECT 1 FROM public.users
      WHERE id = auth.uid() AND role = 'Main-Contractor'
    )
  );

-- 5. Verify policies
SELECT policyname, cmd, qual
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'users'
ORDER BY cmd, policyname;
