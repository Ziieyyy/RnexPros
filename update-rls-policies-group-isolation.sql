-- Migration: Update RLS policies for group isolation
-- Task: 21.2
-- Requirements: 15.3, 15.4, 15.6
-- Description: This migration updates all table RLS policies to filter by group_id,
--              ensuring users can only access data in their own group.

-- ============================================================================
-- HELPER FUNCTION: Get current user's group_id
-- ============================================================================

CREATE OR REPLACE FUNCTION get_user_group_id()
RETURNS UUID AS $
BEGIN
  RETURN (SELECT group_id FROM users WHERE id = auth.uid());
END;
$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ============================================================================
-- USER_GROUP TABLE POLICIES
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view their own group" ON user_group;
DROP POLICY IF EXISTS "System can insert groups" ON user_group;

-- Users can view their own group only
CREATE POLICY "Users can view their own group" ON user_group
FOR SELECT TO authenticated
USING (id = get_user_group_id());

-- Only authenticated users can insert groups (for initial setup)
CREATE POLICY "System can insert groups" ON user_group
FOR INSERT TO authenticated
WITH CHECK (true);

-- ============================================================================
-- USERS TABLE POLICIES
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view all users" ON users;
DROP POLICY IF EXISTS "Users can insert own profile" ON users;
DROP POLICY IF EXISTS "Users can update own profile" ON users;

-- Users can view users in their own group only
CREATE POLICY "Users can view users in own group" ON users
FOR SELECT TO authenticated
USING (group_id = get_user_group_id());

-- Users can insert their own profile with their group_id
CREATE POLICY "Users can insert own profile" ON users
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = id AND group_id = get_user_group_id());

-- Users can update their own profile (but not change group_id)
CREATE POLICY "Users can update own profile" ON users
FOR UPDATE TO authenticated
USING (auth.uid() = id AND group_id = get_user_group_id())
WITH CHECK (auth.uid() = id AND group_id = get_user_group_id());

-- ============================================================================
-- JOBS TABLE POLICIES
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "All roles can view jobs" ON jobs;
DROP POLICY IF EXISTS "Main-Contractor can create jobs" ON jobs;
DROP POLICY IF EXISTS "Main-Contractor can update jobs" ON jobs;

-- Users can view jobs in their own group only
CREATE POLICY "Users can view jobs in own group" ON jobs
FOR SELECT TO authenticated
USING (group_id = get_user_group_id());

-- Only Main-Contractor can create jobs (group_id set by trigger)
CREATE POLICY "Main-Contractor can create jobs in own group" ON jobs
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  AND group_id = get_user_group_id()
);

-- Only Main-Contractor can update jobs in their own group
CREATE POLICY "Main-Contractor can update jobs in own group" ON jobs
FOR UPDATE TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  AND group_id = get_user_group_id()
)
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  AND group_id = get_user_group_id()
);

-- ============================================================================
-- SCHEDULES TABLE POLICIES
-- ============================================================================

-- First, add group_id to schedules table if not exists
ALTER TABLE schedules 
ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES user_group(id) ON DELETE CASCADE;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_schedules_group_id ON schedules(group_id);

-- Set group_id for existing schedules from their associated jobs
UPDATE schedules s
SET group_id = j.group_id
FROM jobs j
WHERE s.id = j.schedule_id AND s.group_id IS NULL;

-- For schedules without associated jobs, set to default group
UPDATE schedules
SET group_id = (SELECT id FROM user_group LIMIT 1)
WHERE group_id IS NULL;

-- Make group_id NOT NULL
ALTER TABLE schedules 
ALTER COLUMN group_id SET NOT NULL;

-- Create trigger to auto-set group_id
DROP TRIGGER IF EXISTS set_schedules_group_id ON schedules;
CREATE TRIGGER set_schedules_group_id
  BEFORE INSERT ON schedules
  FOR EACH ROW
  EXECUTE FUNCTION set_group_id_from_user();

-- Drop existing policies
DROP POLICY IF EXISTS "All roles can view schedules" ON schedules;
DROP POLICY IF EXISTS "Main-Contractor can create schedules" ON schedules;
DROP POLICY IF EXISTS "Main-Contractor can update schedules" ON schedules;

-- Users can view schedules in their own group only
CREATE POLICY "Users can view schedules in own group" ON schedules
FOR SELECT TO authenticated
USING (group_id = get_user_group_id());

-- Only Main-Contractor can create schedules in their own group
CREATE POLICY "Main-Contractor can create schedules in own group" ON schedules
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  AND group_id = get_user_group_id()
);

-- Only Main-Contractor can update schedules in their own group
CREATE POLICY "Main-Contractor can update schedules in own group" ON schedules
FOR UPDATE TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  AND group_id = get_user_group_id()
)
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  AND group_id = get_user_group_id()
);

-- ============================================================================
-- DAILY_LOGS TABLE POLICIES
-- ============================================================================

-- Add group_id to daily_logs table (inherited from job)
ALTER TABLE daily_logs 
ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES user_group(id) ON DELETE CASCADE;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_daily_logs_group_id ON daily_logs(group_id);

-- Set group_id for existing daily_logs from their associated jobs
UPDATE daily_logs dl
SET group_id = j.group_id
FROM jobs j
WHERE dl.job_id = j.id AND dl.group_id IS NULL;

-- Make group_id NOT NULL
ALTER TABLE daily_logs 
ALTER COLUMN group_id SET NOT NULL;

-- Create trigger to auto-set group_id from job
CREATE OR REPLACE FUNCTION set_daily_log_group_id()
RETURNS TRIGGER AS $
BEGIN
  -- Set group_id from the associated job's group_id
  IF NEW.group_id IS NULL AND NEW.job_id IS NOT NULL THEN
    NEW.group_id := (SELECT group_id FROM jobs WHERE id = NEW.job_id);
  END IF;
  RETURN NEW;
END;
$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS set_daily_logs_group_id ON daily_logs;
CREATE TRIGGER set_daily_logs_group_id
  BEFORE INSERT ON daily_logs
  FOR EACH ROW
  EXECUTE FUNCTION set_daily_log_group_id();

-- Drop existing policies
DROP POLICY IF EXISTS "Roles can view logs based on type" ON daily_logs;
DROP POLICY IF EXISTS "Users can create their own daily logs" ON daily_logs;
DROP POLICY IF EXISTS "Users can update their own daily logs" ON daily_logs;
DROP POLICY IF EXISTS "Sub-Contractors can create sub-contractor logs" ON daily_logs;
DROP POLICY IF EXISTS "Project Coordinators can create client logs" ON daily_logs;

-- Users can view logs based on type AND group
CREATE POLICY "Roles can view logs in own group based on type" ON daily_logs
FOR SELECT TO authenticated
USING (
  group_id = get_user_group_id()
  AND (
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
  )
);

-- Sub-Contractors can create sub-contractor logs in their own group
CREATE POLICY "Sub-Contractors can create logs in own group" ON daily_logs
FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = user_id 
  AND (SELECT role FROM users WHERE id = auth.uid()) = 'Sub-Contractor' 
  AND log_type = 'subcon_log'
  AND group_id = get_user_group_id()
);

-- Project Coordinators can create client logs in their own group
CREATE POLICY "Project Coordinators can create logs in own group" ON daily_logs
FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = user_id 
  AND (SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator' 
  AND log_type = 'client_log'
  AND group_id = get_user_group_id()
);

-- Users can update their own daily logs in their own group
CREATE POLICY "Users can update own logs in own group" ON daily_logs
FOR UPDATE TO authenticated
USING (
  auth.uid() = user_id 
  AND group_id = get_user_group_id()
)
WITH CHECK (
  auth.uid() = user_id 
  AND group_id = get_user_group_id()
);

-- ============================================================================
-- VARIATION_ORDERS TABLE POLICIES
-- ============================================================================

-- Add group_id to variation_orders table (inherited from job)
ALTER TABLE variation_orders 
ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES user_group(id) ON DELETE CASCADE;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_variation_orders_group_id ON variation_orders(group_id);

-- Set group_id for existing variation_orders from their associated jobs
UPDATE variation_orders vo
SET group_id = j.group_id
FROM jobs j
WHERE vo.job_id = j.id AND vo.group_id IS NULL;

-- Make group_id NOT NULL
ALTER TABLE variation_orders 
ALTER COLUMN group_id SET NOT NULL;

-- Create trigger to auto-set group_id from job
CREATE OR REPLACE FUNCTION set_variation_order_group_id()
RETURNS TRIGGER AS $
BEGIN
  -- Set group_id from the associated job's group_id
  IF NEW.group_id IS NULL AND NEW.job_id IS NOT NULL THEN
    NEW.group_id := (SELECT group_id FROM jobs WHERE id = NEW.job_id);
  END IF;
  RETURN NEW;
END;
$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS set_variation_orders_group_id ON variation_orders;
CREATE TRIGGER set_variation_orders_group_id
  BEFORE INSERT ON variation_orders
  FOR EACH ROW
  EXECUTE FUNCTION set_variation_order_group_id();

-- Drop existing policies
DROP POLICY IF EXISTS "All roles can view variation orders" ON variation_orders;
DROP POLICY IF EXISTS "Main-Contractor can create variation orders" ON variation_orders;
DROP POLICY IF EXISTS "Main-Contractor can update variation orders" ON variation_orders;
DROP POLICY IF EXISTS "Client can review variation orders" ON variation_orders;

-- Users can view variation orders in their own group only
CREATE POLICY "Users can view variation orders in own group" ON variation_orders
FOR SELECT TO authenticated
USING (group_id = get_user_group_id());

-- Only Main-Contractor can create variation orders in their own group
CREATE POLICY "Main-Contractor can create VOs in own group" ON variation_orders
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  AND group_id = get_user_group_id()
);

-- Only Main-Contractor can update variation orders in their own group
CREATE POLICY "Main-Contractor can update VOs in own group" ON variation_orders
FOR UPDATE TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  AND group_id = get_user_group_id()
)
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  AND group_id = get_user_group_id()
);

-- Only Client can review variation orders in their own group
CREATE POLICY "Client can review VOs in own group" ON variation_orders
FOR UPDATE TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Client'
  AND group_id = get_user_group_id()
  AND status IN ('accepted', 'rejected')
)
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Client'
  AND group_id = get_user_group_id()
  AND status IN ('accepted', 'rejected')
);

-- ============================================================================
-- GANTT_CHARTS TABLE POLICIES
-- ============================================================================

-- Add group_id to gantt_charts table (inherited from job)
ALTER TABLE gantt_charts 
ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES user_group(id) ON DELETE CASCADE;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_gantt_charts_group_id ON gantt_charts(group_id);

-- Set group_id for existing gantt_charts from their associated jobs
UPDATE gantt_charts gc
SET group_id = j.group_id
FROM jobs j
WHERE gc.job_id = j.id AND gc.group_id IS NULL;

-- Make group_id NOT NULL
ALTER TABLE gantt_charts 
ALTER COLUMN group_id SET NOT NULL;

-- Create trigger to auto-set group_id from job
CREATE OR REPLACE FUNCTION set_gantt_chart_group_id()
RETURNS TRIGGER AS $
BEGIN
  -- Set group_id from the associated job's group_id
  IF NEW.group_id IS NULL AND NEW.job_id IS NOT NULL THEN
    NEW.group_id := (SELECT group_id FROM jobs WHERE id = NEW.job_id);
  END IF;
  RETURN NEW;
END;
$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS set_gantt_charts_group_id ON gantt_charts;
CREATE TRIGGER set_gantt_charts_group_id
  BEFORE INSERT ON gantt_charts
  FOR EACH ROW
  EXECUTE FUNCTION set_gantt_chart_group_id();

-- Drop existing policies
DROP POLICY IF EXISTS "All roles can view gantt charts" ON gantt_charts;
DROP POLICY IF EXISTS "Main-Contractor can create gantt charts" ON gantt_charts;
DROP POLICY IF EXISTS "Main-Contractor can update gantt charts" ON gantt_charts;

-- Users can view gantt charts in their own group only
CREATE POLICY "Users can view gantt charts in own group" ON gantt_charts
FOR SELECT TO authenticated
USING (group_id = get_user_group_id());

-- Only Main-Contractor can create gantt charts in their own group
CREATE POLICY "Main-Contractor can create gantt charts in own group" ON gantt_charts
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  AND group_id = get_user_group_id()
);

-- Only Main-Contractor can update gantt charts in their own group
CREATE POLICY "Main-Contractor can update gantt charts in own group" ON gantt_charts
FOR UPDATE TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  AND group_id = get_user_group_id()
)
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  AND group_id = get_user_group_id()
);

-- ============================================================================
-- LOG_COMMENTS TABLE POLICIES
-- ============================================================================

-- Add group_id to log_comments table (inherited from log)
ALTER TABLE log_comments 
ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES user_group(id) ON DELETE CASCADE;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_log_comments_group_id ON log_comments(group_id);

-- Set group_id for existing log_comments from their associated logs
UPDATE log_comments lc
SET group_id = dl.group_id
FROM daily_logs dl
WHERE lc.log_id = dl.id AND lc.group_id IS NULL;

-- Make group_id NOT NULL
ALTER TABLE log_comments 
ALTER COLUMN group_id SET NOT NULL;

-- Create trigger to auto-set group_id from log
CREATE OR REPLACE FUNCTION set_log_comment_group_id()
RETURNS TRIGGER AS $
BEGIN
  -- Set group_id from the associated log's group_id
  IF NEW.group_id IS NULL AND NEW.log_id IS NOT NULL THEN
    NEW.group_id := (SELECT group_id FROM daily_logs WHERE id = NEW.log_id);
  END IF;
  RETURN NEW;
END;
$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS set_log_comments_group_id ON log_comments;
CREATE TRIGGER set_log_comments_group_id
  BEFORE INSERT ON log_comments
  FOR EACH ROW
  EXECUTE FUNCTION set_log_comment_group_id();

-- Drop existing policies
DROP POLICY IF EXISTS "Roles can view comments based on log access" ON log_comments;
DROP POLICY IF EXISTS "Users can comment on accessible logs" ON log_comments;
DROP POLICY IF EXISTS "Users can update own comments" ON log_comments;
DROP POLICY IF EXISTS "Users can delete own comments" ON log_comments;

-- Users can view comments in their own group based on log access
CREATE POLICY "Users can view comments in own group" ON log_comments
FOR SELECT TO authenticated
USING (
  group_id = get_user_group_id()
  AND EXISTS (
    SELECT 1 FROM daily_logs dl WHERE dl.id = log_comments.log_id
    AND (
      -- Everyone can see comments on general logs
      dl.log_type = 'general'
      OR 
      -- Sub-Contractor logs: visible to Project Coordinator and Main-Contractor
      (dl.log_type = 'subcon_log' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Project Coordinator', 'Main-Contractor'))
      OR
      -- Sub-Contractor can view comments on their own logs
      (dl.log_type = 'subcon_log' AND dl.user_id = auth.uid())
      OR
      -- Client logs: visible to Client and Main-Contractor
      (dl.log_type = 'client_log' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Client', 'Main-Contractor'))
      OR
      -- Project Coordinator can view comments on client logs
      (dl.log_type = 'client_log' AND 
       (SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator')
    )
  )
);

-- Users can create comments on accessible logs in their own group
CREATE POLICY "Users can comment on accessible logs in own group" ON log_comments
FOR INSERT TO authenticated
WITH CHECK (
  group_id = get_user_group_id()
  AND EXISTS (
    SELECT 1 FROM daily_logs dl WHERE dl.id = log_comments.log_id
    AND (
      -- Everyone can comment on general logs
      dl.log_type = 'general'
      OR 
      -- Sub-Contractor logs: Project Coordinator and Main-Contractor can comment
      (dl.log_type = 'subcon_log' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Project Coordinator', 'Main-Contractor'))
      OR
      -- Sub-Contractor can comment on their own logs
      (dl.log_type = 'subcon_log' AND dl.user_id = auth.uid())
      OR
      -- Client logs: Client and Main-Contractor can comment
      (dl.log_type = 'client_log' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Client', 'Main-Contractor'))
    )
  )
);

-- Users can update their own comments in their own group
CREATE POLICY "Users can update own comments in own group" ON log_comments
FOR UPDATE TO authenticated
USING (
  auth.uid() = user_id 
  AND group_id = get_user_group_id()
)
WITH CHECK (
  auth.uid() = user_id 
  AND group_id = get_user_group_id()
);

-- Users can delete their own comments in their own group
CREATE POLICY "Users can delete own comments in own group" ON log_comments
FOR DELETE TO authenticated
USING (
  auth.uid() = user_id 
  AND group_id = get_user_group_id()
);

-- ============================================================================
-- LOG_ATTACHMENTS TABLE POLICIES
-- ============================================================================

-- Add group_id to log_attachments table (inherited from log)
ALTER TABLE log_attachments 
ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES user_group(id) ON DELETE CASCADE;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_log_attachments_group_id ON log_attachments(group_id);

-- Set group_id for existing log_attachments from their associated logs
UPDATE log_attachments la
SET group_id = dl.group_id
FROM daily_logs dl
WHERE la.log_id = dl.id AND la.group_id IS NULL;

-- Make group_id NOT NULL
ALTER TABLE log_attachments 
ALTER COLUMN group_id SET NOT NULL;

-- Create trigger to auto-set group_id from log
CREATE OR REPLACE FUNCTION set_log_attachment_group_id()
RETURNS TRIGGER AS $
BEGIN
  -- Set group_id from the associated log's group_id
  IF NEW.group_id IS NULL AND NEW.log_id IS NOT NULL THEN
    NEW.group_id := (SELECT group_id FROM daily_logs WHERE id = NEW.log_id);
  END IF;
  RETURN NEW;
END;
$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS set_log_attachments_group_id ON log_attachments;
CREATE TRIGGER set_log_attachments_group_id
  BEFORE INSERT ON log_attachments
  FOR EACH ROW
  EXECUTE FUNCTION set_log_attachment_group_id();

-- Drop existing policies
DROP POLICY IF EXISTS "Users can attach files to accessible logs" ON log_attachments;

-- Users can access attachments in their own group based on log access
CREATE POLICY "Users can access attachments in own group" ON log_attachments
FOR ALL TO authenticated
USING (
  group_id = get_user_group_id()
  AND (
    auth.uid() = (
      SELECT user_id FROM daily_logs WHERE daily_logs.id = log_attachments.log_id
    )
    OR
    EXISTS (
      SELECT 1 FROM daily_logs dl WHERE dl.id = log_attachments.log_id
      AND (
        -- Everyone can access attachments on general logs
        dl.log_type = 'general'
        OR 
        -- Sub-Contractor logs: Project Coordinator and Main-Contractor can access
        (dl.log_type = 'subcon_log' AND 
         (SELECT role FROM users WHERE id = auth.uid()) IN ('Project Coordinator', 'Main-Contractor'))
        OR
        -- Sub-Contractor can access their own log attachments
        (dl.log_type = 'subcon_log' AND dl.user_id = auth.uid())
        OR
        -- Client logs: Client and Main-Contractor can access
        (dl.log_type = 'client_log' AND 
         (SELECT role FROM users WHERE id = auth.uid()) IN ('Client', 'Main-Contractor'))
        OR
        -- Project Coordinator can access client log attachments
        (dl.log_type = 'client_log' AND 
         (SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator')
      )
    )
  )
);

-- ============================================================================
-- VENDOR TABLE POLICIES (if table exists)
-- ============================================================================

-- Check if vendor table exists and update policies
DO $ 
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'vendor') THEN
    -- Drop existing policies
    EXECUTE 'DROP POLICY IF EXISTS "All roles can view vendors" ON vendor';
    EXECUTE 'DROP POLICY IF EXISTS "Main-Contractor can create vendors" ON vendor';
    EXECUTE 'DROP POLICY IF EXISTS "Main-Contractor can update vendors" ON vendor';
    EXECUTE 'DROP POLICY IF EXISTS "Main-Contractor can delete vendors" ON vendor';
    
    -- Users can view vendors in their own group only
    EXECUTE 'CREATE POLICY "Users can view vendors in own group" ON vendor
      FOR SELECT TO authenticated
      USING (group_id = get_user_group_id())';
    
    -- Only Main-Contractor can create vendors in their own group
    EXECUTE 'CREATE POLICY "Main-Contractor can create vendors in own group" ON vendor
      FOR INSERT TO authenticated
      WITH CHECK (
        (SELECT role FROM users WHERE id = auth.uid()) = ''Main-Contractor''
        AND group_id = get_user_group_id()
      )';
    
    -- Only Main-Contractor can update vendors in their own group
    EXECUTE 'CREATE POLICY "Main-Contractor can update vendors in own group" ON vendor
      FOR UPDATE TO authenticated
      USING (
        (SELECT role FROM users WHERE id = auth.uid()) = ''Main-Contractor''
        AND group_id = get_user_group_id()
      )
      WITH CHECK (
        (SELECT role FROM users WHERE id = auth.uid()) = ''Main-Contractor''
        AND group_id = get_user_group_id()
      )';
    
    -- Only Main-Contractor can delete vendors in their own group
    EXECUTE 'CREATE POLICY "Main-Contractor can delete vendors in own group" ON vendor
      FOR DELETE TO authenticated
      USING (
        (SELECT role FROM users WHERE id = auth.uid()) = ''Main-Contractor''
        AND group_id = get_user_group_id()
      )';
  END IF;
END $;

-- ============================================================================
-- JOB_MEMBERS TABLE POLICIES (if table exists)
-- ============================================================================

-- Check if job_members table exists and update policies
DO $ 
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'job_members') THEN
    -- Add group_id to job_members table (inherited from job)
    EXECUTE 'ALTER TABLE job_members 
      ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES user_group(id) ON DELETE CASCADE';
    
    -- Create index for performance
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_job_members_group_id ON job_members(group_id)';
    
    -- Set group_id for existing job_members from their associated jobs
    EXECUTE 'UPDATE job_members jm
      SET group_id = j.group_id
      FROM jobs j
      WHERE jm.job_id = j.id AND jm.group_id IS NULL';
    
    -- Make group_id NOT NULL
    EXECUTE 'ALTER TABLE job_members 
      ALTER COLUMN group_id SET NOT NULL';
    
    -- Create trigger to auto-set group_id from job
    EXECUTE 'CREATE OR REPLACE FUNCTION set_job_member_group_id()
      RETURNS TRIGGER AS $func$
      BEGIN
        IF NEW.group_id IS NULL AND NEW.job_id IS NOT NULL THEN
          NEW.group_id := (SELECT group_id FROM jobs WHERE id = NEW.job_id);
        END IF;
        RETURN NEW;
      END;
      $func$ LANGUAGE plpgsql SECURITY DEFINER';
    
    EXECUTE 'DROP TRIGGER IF EXISTS set_job_members_group_id ON job_members';
    EXECUTE 'CREATE TRIGGER set_job_members_group_id
      BEFORE INSERT ON job_members
      FOR EACH ROW
      EXECUTE FUNCTION set_job_member_group_id()';
    
    -- Drop existing policies
    EXECUTE 'DROP POLICY IF EXISTS "Users can view job members" ON job_members';
    EXECUTE 'DROP POLICY IF EXISTS "Main-Contractor can manage job members" ON job_members';
    
    -- Users can view job members in their own group
    EXECUTE 'CREATE POLICY "Users can view job members in own group" ON job_members
      FOR SELECT TO authenticated
      USING (group_id = get_user_group_id())';
    
    -- Only Main-Contractor can manage job members in their own group
    EXECUTE 'CREATE POLICY "Main-Contractor can manage job members in own group" ON job_members
      FOR ALL TO authenticated
      USING (
        (SELECT role FROM users WHERE id = auth.uid()) = ''Main-Contractor''
        AND group_id = get_user_group_id()
      )
      WITH CHECK (
        (SELECT role FROM users WHERE id = auth.uid()) = ''Main-Contractor''
        AND group_id = get_user_group_id()
      )';
  END IF;
END $;

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================

-- Summary:
-- 1. Created helper function get_user_group_id() for consistent group filtering
-- 2. Updated all table RLS policies to filter by group_id
-- 3. Added group_id columns to all job-scoped tables (schedules, daily_logs, 
--    variation_orders, gantt_charts, log_comments, log_attachments)
-- 4. Created triggers to auto-set group_id on insert for all tables
-- 5. Ensured users can only access data in their own group
-- 6. Maintained role-based access control within group boundaries

-- Next steps:
-- - Run task 21.3 to write property test for group data isolation
-- - Run task 21.4 to update AuthContext to include group_id in session
-- - Run task 21.5 to write unit tests for multi-tenancy
