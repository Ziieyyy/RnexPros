-- Fix database errors causing 500 and 404 responses
-- This script addresses RLS policy issues and missing tables

-- ============================================================================
-- PART 1: Fix the get_user_group_id() function to handle NULL gracefully
-- ============================================================================

-- Drop and recreate the function to handle NULL values properly
DROP FUNCTION IF EXISTS get_user_group_id();

CREATE OR REPLACE FUNCTION get_user_group_id()
RETURNS UUID AS $$
DECLARE
  user_group UUID;
BEGIN
  -- Get the user's group_id, return NULL if user doesn't exist or has no group
  SELECT group_id INTO user_group FROM users WHERE id = auth.uid();
  RETURN user_group;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ============================================================================
-- PART 2: Fix RLS policies on jobs table to handle NULL group_id
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view jobs in own group" ON jobs;
DROP POLICY IF EXISTS "Users can view assigned jobs" ON jobs;
DROP POLICY IF EXISTS "All roles can view jobs" ON jobs;

-- Create a policy that works whether or not group_id exists
DO $$
DECLARE
  has_group_id BOOLEAN;
BEGIN
  -- Check if group_id column exists on jobs table
  SELECT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'jobs' 
    AND column_name = 'group_id'
  ) INTO has_group_id;

  IF has_group_id THEN
    -- If group_id exists, use group-aware policy with NULL handling
    EXECUTE 'CREATE POLICY "Users can view jobs" ON jobs
      FOR SELECT TO authenticated
      USING (
        group_id IS NULL 
        OR group_id = get_user_group_id() 
        OR get_user_group_id() IS NULL
      )';
  ELSE
    -- If group_id doesn't exist, allow all authenticated users to view jobs
    EXECUTE 'CREATE POLICY "All roles can view jobs" ON jobs
      FOR SELECT TO authenticated
      USING (true)';
  END IF;
END $$;

-- ============================================================================
-- PART 3: Create schedule_items table if it doesn't exist
-- ============================================================================

CREATE TABLE IF NOT EXISTS schedule_items (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status VARCHAR(50) DEFAULT 'pending',
  assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on schedule_items
ALTER TABLE schedule_items ENABLE ROW LEVEL SECURITY;

-- Create RLS policy for schedule_items
DROP POLICY IF EXISTS "Users can view schedule items" ON schedule_items;
CREATE POLICY "Users can view schedule items" ON schedule_items
FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "Users can create schedule items" ON schedule_items;
CREATE POLICY "Users can create schedule items" ON schedule_items
FOR INSERT TO authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Users can update schedule items" ON schedule_items;
CREATE POLICY "Users can update schedule items" ON schedule_items
FOR UPDATE TO authenticated
USING (true);

DROP POLICY IF EXISTS "Users can delete schedule items" ON schedule_items;
CREATE POLICY "Users can delete schedule items" ON schedule_items
FOR DELETE TO authenticated
USING (true);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_schedule_items_job_id ON schedule_items(job_id);
CREATE INDEX IF NOT EXISTS idx_schedule_items_dates ON schedule_items(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_schedule_items_assigned_to ON schedule_items(assigned_to);

-- ============================================================================
-- PART 4: Fix other table policies that might be causing issues
-- ============================================================================

-- Fix daily_logs policies
DROP POLICY IF EXISTS "Roles can view logs in own group based on type" ON daily_logs;
DROP POLICY IF EXISTS "Roles can view logs based on type" ON daily_logs;

CREATE POLICY "Roles can view logs based on type" ON daily_logs
FOR SELECT TO authenticated
USING (
  -- Everyone can see general logs
  log_type = 'general'
  OR 
  -- Sub-Contractor logs: visible to Project Coordinator and Main-Contractor
  (log_type = 'subcon_log' AND 
   (SELECT role FROM users WHERE id = auth.uid()) IN ('Project Coordinator', 'Main-Contractor'))
  OR
  -- Sub-Contractor can view their own SubCon logs
  (log_type = 'subcon_log' AND auth.uid() = user_id)
  OR
  -- Client logs: visible to Client and Main-Contractor
  (log_type = 'client_log' AND 
   (SELECT role FROM users WHERE id = auth.uid()) IN ('Client', 'Main-Contractor'))
  OR
  -- Project Coordinator can view client logs
  (log_type = 'client_log' AND 
   (SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator')
);

-- Fix variation_orders policies
DROP POLICY IF EXISTS "Users can view variation orders in own group" ON variation_orders;
DROP POLICY IF EXISTS "All roles can view variation orders" ON variation_orders;

CREATE POLICY "All roles can view variation orders" ON variation_orders
FOR SELECT TO authenticated
USING (true);

-- Fix gantt_charts policies
DROP POLICY IF EXISTS "Users can view gantt charts in own group" ON gantt_charts;
DROP POLICY IF EXISTS "All roles can view gantt charts" ON gantt_charts;

CREATE POLICY "All roles can view gantt charts" ON gantt_charts
FOR SELECT TO authenticated
USING (true);

-- ============================================================================
-- VERIFICATION
-- ============================================================================

-- Test that the function works
SELECT get_user_group_id();

-- Verify schedule_items table exists
SELECT table_name 
FROM information_schema.tables 
WHERE table_name = 'schedule_items';

-- Show all policies on jobs table
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual
FROM pg_policies
WHERE tablename = 'jobs';
