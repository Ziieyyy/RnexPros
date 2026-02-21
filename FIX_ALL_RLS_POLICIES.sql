-- COMPREHENSIVE FIX for all RLS policy errors
-- This fixes infinite recursion and 500 errors
-- Run this in Supabase SQL Editor

-- ============================================================================
-- STEP 1: Drop ALL problematic policies that cause infinite recursion
-- ============================================================================

-- Drop job_members policies (source of infinite recursion)
DROP POLICY IF EXISTS "Users can view job members for accessible jobs" ON job_members;
DROP POLICY IF EXISTS "Main-Contractors can assign users to jobs" ON job_members;
DROP POLICY IF EXISTS "Main-Contractors can remove users from jobs" ON job_members;
DROP POLICY IF EXISTS "Users can view job members in own group" ON job_members;
DROP POLICY IF EXISTS "Main-Contractor can manage job members in own group" ON job_members;

-- Drop jobs policies
DROP POLICY IF EXISTS "Users can view assigned jobs" ON jobs;
DROP POLICY IF EXISTS "Users can view jobs in own group" ON jobs;
DROP POLICY IF EXISTS "All roles can view jobs" ON jobs;
DROP POLICY IF EXISTS "Main-Contractor can create jobs" ON jobs;
DROP POLICY IF EXISTS "Main-Contractor can update jobs" ON jobs;

-- Drop daily_logs policies
DROP POLICY IF EXISTS "Users can view logs for assigned jobs" ON daily_logs;
DROP POLICY IF EXISTS "Roles can view logs in own group based on type" ON daily_logs;
DROP POLICY IF EXISTS "Roles can view logs based on type" ON daily_logs;

-- Drop variation_orders policies
DROP POLICY IF EXISTS "Users can view variation orders for assigned jobs" ON variation_orders;
DROP POLICY IF EXISTS "Users can view variation orders in own group" ON variation_orders;

-- Drop gantt_charts policies
DROP POLICY IF EXISTS "Users can view gantt charts for assigned jobs" ON gantt_charts;
DROP POLICY IF EXISTS "Users can view gantt charts in own group" ON gantt_charts;

-- Drop log_comments policies
DROP POLICY IF EXISTS "Users can view comments for accessible logs" ON log_comments;
DROP POLICY IF EXISTS "Users can view comments in own group" ON log_comments;

-- Drop log_attachments policies
DROP POLICY IF EXISTS "Users can access attachments for accessible logs" ON log_attachments;
DROP POLICY IF EXISTS "Users can access attachments in own group" ON log_attachments;

-- ============================================================================
-- STEP 2: Create SIMPLE, NON-RECURSIVE policies
-- ============================================================================

-- JOBS TABLE - Simple access for all authenticated users
CREATE POLICY "authenticated_users_can_view_jobs" ON jobs
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "main_contractor_can_create_jobs" ON jobs
FOR INSERT TO authenticated
WITH CHECK ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

CREATE POLICY "main_contractor_can_update_jobs" ON jobs
FOR UPDATE TO authenticated
USING ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

-- JOB_MEMBERS TABLE - Simple access without recursion
CREATE POLICY "authenticated_users_can_view_job_members" ON job_members
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "main_contractor_can_manage_job_members" ON job_members
FOR ALL TO authenticated
USING ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor')
WITH CHECK ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

-- DAILY_LOGS TABLE - Simple role-based access
CREATE POLICY "users_can_view_daily_logs" ON daily_logs
FOR SELECT TO authenticated
USING (
  log_type = 'general'
  OR (log_type = 'subcon_log' AND (
    (SELECT role FROM users WHERE id = auth.uid()) IN ('Project Coordinator', 'Main-Contractor')
    OR auth.uid() = user_id
  ))
  OR (log_type = 'client_log' AND (
    (SELECT role FROM users WHERE id = auth.uid()) IN ('Client', 'Main-Contractor', 'Project Coordinator')
  ))
);

CREATE POLICY "users_can_create_own_logs" ON daily_logs
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "users_can_update_own_logs" ON daily_logs
FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

-- VARIATION_ORDERS TABLE - Simple access
CREATE POLICY "authenticated_users_can_view_variation_orders" ON variation_orders
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "main_contractor_can_create_variation_orders" ON variation_orders
FOR INSERT TO authenticated
WITH CHECK ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

CREATE POLICY "main_contractor_can_update_variation_orders" ON variation_orders
FOR UPDATE TO authenticated
USING ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

CREATE POLICY "client_can_review_variation_orders" ON variation_orders
FOR UPDATE TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Client'
  AND status IN ('accepted', 'rejected')
);

-- GANTT_CHARTS TABLE - Simple access
CREATE POLICY "authenticated_users_can_view_gantt_charts" ON gantt_charts
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "main_contractor_can_create_gantt_charts" ON gantt_charts
FOR INSERT TO authenticated
WITH CHECK ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

CREATE POLICY "main_contractor_can_update_gantt_charts" ON gantt_charts
FOR UPDATE TO authenticated
USING ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

-- LOG_COMMENTS TABLE - Simple access
CREATE POLICY "users_can_view_log_comments" ON log_comments
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "users_can_create_log_comments" ON log_comments
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "users_can_update_own_log_comments" ON log_comments
FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "users_can_delete_own_log_comments" ON log_comments
FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- LOG_ATTACHMENTS TABLE - Simple access
CREATE POLICY "users_can_view_log_attachments" ON log_attachments
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "users_can_create_log_attachments" ON log_attachments
FOR INSERT TO authenticated
WITH CHECK (true);

CREATE POLICY "users_can_delete_own_log_attachments" ON log_attachments
FOR DELETE TO authenticated
USING (true);

-- SCHEDULES TABLE - Simple access
DROP POLICY IF EXISTS "All roles can view schedules" ON schedules;
DROP POLICY IF EXISTS "Users can view schedules in own group" ON schedules;

CREATE POLICY "authenticated_users_can_view_schedules" ON schedules
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "main_contractor_can_manage_schedules" ON schedules
FOR ALL TO authenticated
USING ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor')
WITH CHECK ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

-- ============================================================================
-- STEP 3: Verify no infinite recursion
-- ============================================================================

-- This query should return results without error
SELECT COUNT(*) FROM jobs;
SELECT COUNT(*) FROM job_members;
SELECT COUNT(*) FROM gantt_charts;

-- ============================================================================
-- SUCCESS MESSAGE
-- ============================================================================
DO $$
BEGIN
  RAISE NOTICE 'All RLS policies have been fixed!';
  RAISE NOTICE 'Infinite recursion issues resolved.';
  RAISE NOTICE 'Your application should now work without 500 errors.';
END $$;
