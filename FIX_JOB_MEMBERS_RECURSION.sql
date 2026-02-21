-- ============================================================================
-- FIX: Infinite recursion in job_members SELECT policy
-- ============================================================================
-- 
-- ERROR: "infinite recursion detected in policy for relation "job_members""
-- (code: 42P17)
--
-- ROOT CAUSE:
--   The SELECT policy on job_members contains:
--     EXISTS (SELECT 1 FROM job_members jm2 WHERE ...)
--   This causes PostgreSQL to re-evaluate the same policy when reading
--   job_members inside the EXISTS, creating infinite recursion.
--
-- FIX:
--   Use the existing is_member_of_job() function which is SECURITY DEFINER.
--   SECURITY DEFINER functions run as the function owner (bypassing RLS),
--   so the internal query on job_members does NOT trigger the policy again.
--
-- ============================================================================

-- Drop the broken policy
DROP POLICY IF EXISTS "rls_job_members_select" ON job_members;

-- Re-create with SECURITY DEFINER function (no self-reference, no recursion)
CREATE POLICY "rls_job_members_select"
ON job_members FOR SELECT TO authenticated
USING (
  get_my_role() = 'Main-Contractor'
  OR
  -- is_member_of_job is SECURITY DEFINER → bypasses RLS → no recursion
  is_member_of_job(job_id)
);

-- ============================================================================
-- Verify: This should return results without error
-- ============================================================================
SELECT 'job_members' as tbl, COUNT(*) FROM job_members;

DO $$
BEGIN
  RAISE NOTICE '✅ job_members SELECT policy fixed — no more infinite recursion';
END $$;
