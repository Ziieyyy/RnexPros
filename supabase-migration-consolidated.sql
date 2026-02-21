-- ============================================================================
-- RNEXPRO Consolidated Supabase Migration Script
-- ============================================================================
-- This script consolidates all pending migrations for the RNEXPRO system
-- Run this script in your Supabase SQL Editor
-- ============================================================================

-- Enable UUID extension if not exists
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- SECTION 1: Add Missing Columns to Jobs Table
-- ============================================================================

ALTER TABLE jobs ADD COLUMN IF NOT EXISTS reference_no TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS project_type TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS contract_price NUMERIC DEFAULT 0;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS project_manager TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS client_name TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS client_ic TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS client_phone TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS client_email TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS address_street TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS address_city TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS address_postcode TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS address_state TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS property_type TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS square_meters NUMERIC DEFAULT 0;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS specification TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS project_file_url TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS access_control JSONB DEFAULT '[]'::jsonb;

-- ============================================================================
-- SECTION 2: Add Missing Columns to Daily Logs Table
-- ============================================================================

ALTER TABLE daily_logs 
ADD COLUMN IF NOT EXISTS log_type VARCHAR(50) DEFAULT 'general',
ADD COLUMN IF NOT EXISTS work_done TEXT,
ADD COLUMN IF NOT EXISTS work_pending TEXT,
ADD COLUMN IF NOT EXISTS progress_status VARCHAR(50);

-- Update any existing rows to have a default log_type
UPDATE daily_logs 
SET log_type = 'general' 
WHERE log_type IS NULL;

-- Standardize log_type values
UPDATE daily_logs SET log_type = 'subcon' WHERE log_type = 'sub-contractor';
UPDATE daily_logs SET log_type = 'subcon_log' WHERE log_type = 'subcon';
UPDATE daily_logs SET log_type = 'client_log' WHERE log_type = 'client';

-- ============================================================================
-- SECTION 3: Add Review Comment to Variation Orders
-- ============================================================================

ALTER TABLE variation_orders 
ADD COLUMN IF NOT EXISTS review_comment TEXT;

COMMENT ON COLUMN variation_orders.review_comment IS 'Comment provided by the reviewer (Client) when accepting or declining the variation order';

-- ============================================================================
-- SECTION 4: Update Daily Logs RLS Policies (Strict DFD Compliance)
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Roles can view logs based on type" ON daily_logs;
DROP POLICY IF EXISTS "Users can create their own daily logs" ON daily_logs;
DROP POLICY IF EXISTS "Users can update their own daily logs" ON daily_logs;
DROP POLICY IF EXISTS "Sub-Contractors can create sub-contractor logs" ON daily_logs;
DROP POLICY IF EXISTS "Project Coordinators can create client logs" ON daily_logs;
DROP POLICY IF EXISTS "Strict View Policy" ON daily_logs;
DROP POLICY IF EXISTS "Strict Create Policy" ON daily_logs;
DROP POLICY IF EXISTS "Strict Update Policy" ON daily_logs;

-- VIEW POLICY: Strict role-based log visibility
CREATE POLICY "Strict View Policy" ON daily_logs
FOR SELECT TO authenticated
USING (
  -- 1. Sub-Contractor: Can view OWN logs (type='subcon_log')
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Sub-Contractor' 
    AND auth.uid() = user_id 
    AND log_type = 'subcon_log'
  )
  OR
  -- 2. Project Coordinator: Can view ALL 'subcon_log' logs AND 'client_log' logs
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator'
    AND log_type IN ('subcon_log', 'client_log')
  )
  OR
  -- 3. Main-Contractor: Can view ALL logs
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  )
  OR
  -- 4. Client: Can view 'client_log' logs ONLY
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Client'
    AND log_type = 'client_log'
  )
);

-- CREATE POLICY: Strict role-based log creation
CREATE POLICY "Strict Create Policy" ON daily_logs
FOR INSERT TO authenticated
WITH CHECK (
  -- 1. Sub-Contractor: Create 'subcon_log' type only
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Sub-Contractor'
    AND log_type = 'subcon_log'
    AND auth.uid() = user_id
  )
  OR
  -- 2. Project Coordinator: Create 'client_log' type only
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator'
    AND log_type = 'client_log'
    AND auth.uid() = user_id
  )
);

-- UPDATE POLICY: Users can update their own logs
CREATE POLICY "Strict Update Policy" ON daily_logs
FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

-- ============================================================================
-- SECTION 5: Update Log Comments RLS Policies (Strict DFD Compliance)
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Roles can view comments based on log access" ON log_comments;
DROP POLICY IF EXISTS "Users can comment on accessible logs" ON log_comments;
DROP POLICY IF EXISTS "Strict Comment View Policy" ON log_comments;
DROP POLICY IF EXISTS "Strict Comment Create Policy" ON log_comments;
DROP POLICY IF EXISTS "Users can update their own comments" ON log_comments;

-- VIEW POLICY: Can view comments on logs they have access to
CREATE POLICY "Strict Comment View Policy" ON log_comments
FOR SELECT TO authenticated
USING (
   EXISTS (
      SELECT 1 FROM daily_logs dl
      WHERE dl.id = log_comments.log_id
      AND (
         -- Client: Can view comments on Client Logs
         ((SELECT role FROM users WHERE id = auth.uid()) = 'Client' AND dl.log_type = 'client_log')
         OR
         -- Main-Contractor: Can view all comments
         ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor')
         OR
         -- Project Coordinator: Can view comments on SubCon and Client logs
         ((SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator' AND dl.log_type IN ('subcon_log', 'client_log'))
         OR
         -- Sub-Contractor: Can view comments on own logs
         ((SELECT role FROM users WHERE id = auth.uid()) = 'Sub-Contractor' AND dl.user_id = auth.uid() AND dl.log_type = 'subcon_log')
      )
   )
);

-- CREATE POLICY: Only Clients can comment on Client Logs (per DFD)
-- Main-Contractors and Project Coordinators can also comment for communication
CREATE POLICY "Strict Comment Create Policy" ON log_comments
FOR INSERT TO authenticated
WITH CHECK (
   EXISTS (
      SELECT 1 FROM daily_logs dl
      WHERE dl.id = log_comments.log_id
      AND (
         -- Client: Can comment on Client Logs
         ((SELECT role FROM users WHERE id = auth.uid()) = 'Client' AND dl.log_type = 'client_log')
         OR
         -- Main-Contractor: Can comment on all logs
         ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor')
         OR
         -- Project Coordinator: Can comment on SubCon and Client logs
         ((SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator' AND dl.log_type IN ('subcon_log', 'client_log'))
      )
   )
);

-- UPDATE POLICY: Users can update their own comments
CREATE POLICY "Users can update their own comments" ON log_comments
FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

-- ============================================================================
-- SECTION 6: Verify Tables Exist and Have Correct Structure
-- ============================================================================

-- Verify jobs table
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'jobs') THEN
        RAISE EXCEPTION 'jobs table does not exist. Please run database-schema.sql first.';
    END IF;
END $$;

-- Verify daily_logs table
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'daily_logs') THEN
        RAISE EXCEPTION 'daily_logs table does not exist. Please run database-schema.sql first.';
    END IF;
END $$;

-- Verify variation_orders table
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'variation_orders') THEN
        RAISE EXCEPTION 'variation_orders table does not exist. Please run database-schema.sql first.';
    END IF;
END $$;

-- Verify log_comments table
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'log_comments') THEN
        RAISE EXCEPTION 'log_comments table does not exist. Please run database-schema.sql first.';
    END IF;
END $$;

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================

-- Display success message
DO $$
BEGIN
    RAISE NOTICE 'Migration completed successfully!';
    RAISE NOTICE 'Updated tables: jobs, daily_logs, variation_orders, log_comments';
    RAISE NOTICE 'Updated RLS policies for strict DFD compliance';
END $$;
