-- ============================================================================
-- RNEXPRO Database Migrations - Complete Update
-- ============================================================================
-- This script applies all necessary migrations for:
-- 1. Job membership system (strict job-based access control)
-- 2. Client updates feature (integrated with schedule calendar)
-- ============================================================================

-- Enable UUID extension (if not already enabled)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- PART 1: JOB MEMBERSHIP SYSTEM
-- ============================================================================

-- 1. Create job_members table
CREATE TABLE IF NOT EXISTS job_members (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  role VARCHAR(50) NOT NULL,
  assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE(job_id, user_id)
);

-- 2. Enable RLS on job_members
ALTER TABLE job_members ENABLE ROW LEVEL SECURITY;

-- 3. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_job_members_job_id ON job_members(job_id);
CREATE INDEX IF NOT EXISTS idx_job_members_user_id ON job_members(user_id);
CREATE INDEX IF NOT EXISTS idx_job_members_job_user ON job_members(job_id, user_id);

-- 4. RLS Policies for job_members table
DROP POLICY IF EXISTS "Users can view job members for accessible jobs" ON job_members;
CREATE POLICY "Users can view job members for accessible jobs" ON job_members
FOR SELECT TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  OR
  EXISTS (
    SELECT 1 FROM job_members jm 
    WHERE jm.job_id = job_members.job_id 
    AND jm.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Main-Contractors can assign users to jobs" ON job_members;
CREATE POLICY "Main-Contractors can assign users to jobs" ON job_members
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
);

DROP POLICY IF EXISTS "Main-Contractors can remove users from jobs" ON job_members;
CREATE POLICY "Main-Contractors can remove users from jobs" ON job_members
FOR DELETE TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
);

-- 5. Update JOBS table RLS policies
DROP POLICY IF EXISTS "All roles can view jobs" ON jobs;
DROP POLICY IF EXISTS "Main-Contractor can create jobs" ON jobs;
DROP POLICY IF EXISTS "Main-Contractor can update jobs" ON jobs;
DROP POLICY IF EXISTS "Users can view assigned jobs" ON jobs;
DROP POLICY IF EXISTS "Main-Contractors can create jobs" ON jobs;
DROP POLICY IF EXISTS "Main-Contractors can update jobs" ON jobs;

CREATE POLICY "Users can view assigned jobs" ON jobs
FOR SELECT TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  OR
  EXISTS (
    SELECT 1 FROM job_members 
    WHERE job_members.job_id = jobs.id 
    AND job_members.user_id = auth.uid()
  )
);

CREATE POLICY "Main-Contractors can create jobs" ON jobs
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
);

CREATE POLICY "Main-Contractors can update jobs" ON jobs
FOR UPDATE TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
);

-- 6. Update DAILY_LOGS RLS
DROP POLICY IF EXISTS "Roles can view logs based on type" ON daily_logs;
DROP POLICY IF EXISTS "Users can view logs for assigned jobs" ON daily_logs;

CREATE POLICY "Users can view logs for assigned jobs" ON daily_logs
FOR SELECT TO authenticated
USING (
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
    OR
    EXISTS (
      SELECT 1 FROM job_members 
      WHERE job_members.job_id = daily_logs.job_id 
      AND job_members.user_id = auth.uid()
    )
  )
  AND
  (
    log_type = 'general'
    OR 
    (log_type = 'subcon_log' AND 
     (SELECT role FROM users WHERE id = auth.uid()) IN ('Project Coordinator', 'Main-Contractor'))
    OR
    (log_type = 'subcon_log' AND auth.uid() = user_id)
    OR
    (log_type = 'client_log' AND 
     (SELECT role FROM users WHERE id = auth.uid()) IN ('Client', 'Main-Contractor'))
    OR
    (log_type = 'client_log' AND 
     (SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator')
  )
);

-- 7. Update VARIATION_ORDERS RLS
DROP POLICY IF EXISTS "All roles can view variation orders" ON variation_orders;
DROP POLICY IF EXISTS "Main-Contractor can create variation orders" ON variation_orders;
DROP POLICY IF EXISTS "Main-Contractor can update variation orders" ON variation_orders;
DROP POLICY IF EXISTS "Client can review variation orders" ON variation_orders;
DROP POLICY IF EXISTS "Users can view variation orders for assigned jobs" ON variation_orders;
DROP POLICY IF EXISTS "Main-Contractors can create variation orders for accessible jobs" ON variation_orders;
DROP POLICY IF EXISTS "Main-Contractors can update variation orders" ON variation_orders;
DROP POLICY IF EXISTS "Clients can review variation orders for assigned jobs" ON variation_orders;

CREATE POLICY "Users can view variation orders for assigned jobs" ON variation_orders
FOR SELECT TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  OR
  EXISTS (
    SELECT 1 FROM job_members 
    WHERE job_members.job_id = variation_orders.job_id 
    AND job_members.user_id = auth.uid()
  )
);

CREATE POLICY "Main-Contractors can create variation orders for accessible jobs" ON variation_orders
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
);

CREATE POLICY "Main-Contractors can update variation orders" ON variation_orders
FOR UPDATE TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
);

CREATE POLICY "Clients can review variation orders for assigned jobs" ON variation_orders
FOR UPDATE TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Client'
  AND
  EXISTS (
    SELECT 1 FROM job_members 
    WHERE job_members.job_id = variation_orders.job_id 
    AND job_members.user_id = auth.uid()
  )
)
WITH CHECK (status IN ('accepted', 'rejected'));

-- 8. Update GANTT_CHARTS RLS
DROP POLICY IF EXISTS "All roles can view gantt charts" ON gantt_charts;
DROP POLICY IF EXISTS "Users can view gantt charts for assigned jobs" ON gantt_charts;

CREATE POLICY "Users can view gantt charts for assigned jobs" ON gantt_charts
FOR SELECT TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  OR
  EXISTS (
    SELECT 1 FROM job_members 
    WHERE job_members.job_id = gantt_charts.job_id 
    AND job_members.user_id = auth.uid()
  )
);

-- 9. Update LOG_COMMENTS RLS
DROP POLICY IF EXISTS "Roles can view comments based on log access" ON log_comments;
DROP POLICY IF EXISTS "Users can view comments for accessible logs" ON log_comments;
DROP POLICY IF EXISTS "Users can comment on accessible logs" ON log_comments;

CREATE POLICY "Users can view comments for accessible logs" ON log_comments
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM daily_logs dl 
    WHERE dl.id = log_comments.log_id
    AND (
      (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
      OR
      EXISTS (
        SELECT 1 FROM job_members 
        WHERE job_members.job_id = dl.job_id 
        AND job_members.user_id = auth.uid()
      )
    )
    AND (
      dl.log_type = 'general'
      OR 
      (dl.log_type = 'subcon_log' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Project Coordinator', 'Main-Contractor'))
      OR
      (dl.log_type = 'subcon_log' AND dl.user_id = auth.uid())
      OR
      (dl.log_type = 'client_log' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Client', 'Main-Contractor'))
      OR
      (dl.log_type = 'client_log' AND 
       (SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator')
    )
  )
);

CREATE POLICY "Users can comment on accessible logs" ON log_comments
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM daily_logs dl 
    WHERE dl.id = log_comments.log_id
    AND (
      (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
      OR
      EXISTS (
        SELECT 1 FROM job_members 
        WHERE job_members.job_id = dl.job_id 
        AND job_members.user_id = auth.uid()
      )
    )
    AND (
      dl.log_type = 'general'
      OR 
      (dl.log_type = 'subcon_log' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Project Coordinator', 'Main-Contractor'))
      OR
      (dl.log_type = 'subcon_log' AND dl.user_id = auth.uid())
      OR
      (dl.log_type = 'client_log' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Client', 'Main-Contractor'))
    )
  )
);

-- 10. Update LOG_ATTACHMENTS RLS
DROP POLICY IF EXISTS "Users can attach files to accessible logs" ON log_attachments;
DROP POLICY IF EXISTS "Users can access attachments for accessible logs" ON log_attachments;

CREATE POLICY "Users can access attachments for accessible logs" ON log_attachments
FOR ALL TO authenticated
USING (
  auth.uid() = (
    SELECT user_id FROM daily_logs WHERE daily_logs.id = log_attachments.log_id
  )
  OR
  EXISTS (
    SELECT 1 FROM daily_logs dl 
    WHERE dl.id = log_attachments.log_id
    AND (
      (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
      OR
      EXISTS (
        SELECT 1 FROM job_members 
        WHERE job_members.job_id = dl.job_id 
        AND job_members.user_id = auth.uid()
      )
    )
    AND (
      dl.log_type = 'general'
      OR 
      (dl.log_type = 'subcon_log' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Project Coordinator', 'Main-Contractor'))
      OR
      (dl.log_type = 'subcon_log' AND dl.user_id = auth.uid())
      OR
      (dl.log_type = 'client_log' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Client', 'Main-Contractor'))
      OR
      (dl.log_type = 'client_log' AND 
       (SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator')
    )
  )
);

-- 11. Auto-assignment trigger for job creators
CREATE OR REPLACE FUNCTION auto_assign_job_creator()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO job_members (job_id, user_id, role, assigned_by)
  VALUES (NEW.id, auth.uid(), 'Main-Contractor', auth.uid());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_auto_assign_job_creator ON jobs;
CREATE TRIGGER trigger_auto_assign_job_creator
AFTER INSERT ON jobs
FOR EACH ROW
EXECUTE FUNCTION auto_assign_job_creator();

-- 12. Backfill: Assign existing Main-Contractors to all existing jobs
INSERT INTO job_members (job_id, user_id, role, assigned_by)
SELECT 
  j.id as job_id,
  u.id as user_id,
  u.role,
  u.id as assigned_by
FROM jobs j
CROSS JOIN users u
WHERE u.role = 'Main-Contractor'
ON CONFLICT (job_id, user_id) DO NOTHING;

-- ============================================================================
-- PART 2: CLIENT UPDATES FEATURE
-- ============================================================================

-- 1. Create client_updates table
CREATE TABLE IF NOT EXISTS client_updates (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE NOT NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  update_date DATE NOT NULL,
  progress_status VARCHAR(50) NOT NULL,
  executive_summary TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create client_update_photos table
CREATE TABLE IF NOT EXISTS client_update_photos (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  update_id UUID REFERENCES client_updates(id) ON DELETE CASCADE NOT NULL,
  file_url TEXT NOT NULL,
  caption TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Enable RLS
ALTER TABLE client_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_update_photos ENABLE ROW LEVEL SECURITY;

-- 4. Create indexes
CREATE INDEX IF NOT EXISTS idx_client_updates_job_id ON client_updates(job_id);
CREATE INDEX IF NOT EXISTS idx_client_updates_update_date ON client_updates(update_date);
CREATE INDEX IF NOT EXISTS idx_client_update_photos_update_id ON client_update_photos(update_id);

-- 5. RLS Policies for client_updates
DROP POLICY IF EXISTS "Users can view client updates for assigned jobs" ON client_updates;
CREATE POLICY "Users can view client updates for assigned jobs" ON client_updates
FOR SELECT TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  OR
  EXISTS (
    SELECT 1 FROM job_members 
    WHERE job_members.job_id = client_updates.job_id 
    AND job_members.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Authorized roles can create client updates" ON client_updates;
CREATE POLICY "Authorized roles can create client updates" ON client_updates
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) IN ('Main-Contractor', 'Project Coordinator')
  AND
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
    OR
    EXISTS (
      SELECT 1 FROM job_members 
      WHERE job_members.job_id = client_updates.job_id 
      AND job_members.user_id = auth.uid()
    )
  )
);

DROP POLICY IF EXISTS "Creators can update their client updates" ON client_updates;
CREATE POLICY "Creators can update their client updates" ON client_updates
FOR UPDATE TO authenticated
USING (auth.uid() = created_by);

DROP POLICY IF EXISTS "Creators can delete their client updates" ON client_updates;
CREATE POLICY "Creators can delete their client updates" ON client_updates
FOR DELETE TO authenticated
USING (auth.uid() = created_by);

-- 6. RLS Policies for client_update_photos
DROP POLICY IF EXISTS "Users can view photos for accessible updates" ON client_update_photos;
CREATE POLICY "Users can view photos for accessible updates" ON client_update_photos
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM client_updates cu
    WHERE cu.id = client_update_photos.update_id
    AND (
      (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
      OR
      EXISTS (
        SELECT 1 FROM job_members 
        WHERE job_members.job_id = cu.job_id 
        AND job_members.user_id = auth.uid()
      )
    )
  )
);

DROP POLICY IF EXISTS "Creators can add photos to their updates" ON client_update_photos;
CREATE POLICY "Creators can add photos to their updates" ON client_update_photos
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM client_updates 
    WHERE client_updates.id = client_update_photos.update_id 
    AND client_updates.created_by = auth.uid()
  )
);

DROP POLICY IF EXISTS "Creators can delete photos from their updates" ON client_update_photos;
CREATE POLICY "Creators can delete photos from their updates" ON client_update_photos
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM client_updates 
    WHERE client_updates.id = client_update_photos.update_id 
    AND client_updates.created_by = auth.uid()
  )
);

-- 7. Create unified calendar events view
CREATE OR REPLACE VIEW job_calendar_events AS
SELECT 
  cu.id,
  cu.job_id,
  cu.update_date as start_date,
  cu.update_date as end_date,
  'client_update' as event_type,
  CONCAT('Client Update - ', cu.progress_status) as title,
  cu.executive_summary as description,
  cu.progress_status as status,
  cu.created_by,
  cu.created_at
FROM client_updates cu;

-- 8. Grant access to the view
GRANT SELECT ON job_calendar_events TO authenticated;

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================

-- Verify tables were created
DO $$
BEGIN
  RAISE NOTICE 'Migration completed successfully!';
  RAISE NOTICE 'Created tables: job_members, client_updates, client_update_photos';
  RAISE NOTICE 'Created view: job_calendar_events';
  RAISE NOTICE 'Updated RLS policies for all job-scoped tables';
  RAISE NOTICE 'Created auto-assignment trigger for job creators';
END $$;

-- ============================================================================
-- PART 3: FILE DESCRIPTIONS AND ENHANCED LOG ATTACHMENTS
-- ============================================================================

-- 1. Create file_descriptions table
CREATE TABLE IF NOT EXISTS file_descriptions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  description TEXT,
  category VARCHAR(100),  -- e.g., 'photo', 'document', 'drawing'
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Add file_description_id and file_name columns to log_attachments
ALTER TABLE log_attachments 
  ADD COLUMN IF NOT EXISTS file_description_id UUID REFERENCES file_descriptions(id),
  ADD COLUMN IF NOT EXISTS file_name VARCHAR(255);

-- 3. Enable Row Level Security on file_descriptions
ALTER TABLE file_descriptions ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policy: Users can view descriptions for files they can access
DROP POLICY IF EXISTS "Users can view file descriptions for accessible logs" ON file_descriptions;
CREATE POLICY "Users can view file descriptions for accessible logs"
  ON file_descriptions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM log_attachments la
      JOIN daily_logs dl ON la.log_id = dl.id
      WHERE la.file_description_id = file_descriptions.id
      AND (
        -- Main-Contractor can see all logs in their group
        (auth.jwt() ->> 'role' = 'Main-Contractor' AND dl.job_id IN (
          SELECT id FROM jobs WHERE group_id = (
            SELECT group_id FROM users WHERE id = auth.uid()
          )
        ))
        -- Project Coordinator can see all SubCon_Logs and Client_Logs in their group
        OR (auth.jwt() ->> 'role' = 'Project Coordinator' AND dl.log_type IN ('subcon_log', 'client_log') AND dl.job_id IN (
          SELECT id FROM jobs WHERE group_id = (
            SELECT group_id FROM users WHERE id = auth.uid()
          )
        ))
        -- Sub-Contractor can see own SubCon_Logs
        OR (auth.jwt() ->> 'role' = 'Sub-Contractor' AND dl.log_type = 'subcon_log' AND dl.user_id = auth.uid())
        -- Client can see Client_Logs in their group
        OR (auth.jwt() ->> 'role' = 'Client' AND dl.log_type = 'client_log' AND dl.job_id IN (
          SELECT id FROM jobs WHERE group_id = (
            SELECT group_id FROM users WHERE id = auth.uid()
          )
        ))
      )
    )
  );

-- 5. RLS Policy: Users can create descriptions for their uploads
DROP POLICY IF EXISTS "Users can create file descriptions" ON file_descriptions;
CREATE POLICY "Users can create file descriptions"
  ON file_descriptions
  FOR INSERT
  WITH CHECK (created_by = auth.uid());

-- 6. RLS Policy: Users can update their own descriptions
DROP POLICY IF EXISTS "Users can update own file descriptions" ON file_descriptions;
CREATE POLICY "Users can update own file descriptions"
  ON file_descriptions
  FOR UPDATE
  USING (created_by = auth.uid())
  WITH CHECK (created_by = auth.uid());

-- 7. Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_file_descriptions_created_by ON file_descriptions(created_by);
CREATE INDEX IF NOT EXISTS idx_log_attachments_file_description_id ON log_attachments(file_description_id);
CREATE INDEX IF NOT EXISTS idx_log_attachments_log_id ON log_attachments(log_id);

-- 8. Add comments for documentation
COMMENT ON TABLE file_descriptions IS 'Stores metadata describing uploaded files purpose and content';
COMMENT ON COLUMN file_descriptions.category IS 'File category: photo, document, drawing, etc.';
COMMENT ON COLUMN log_attachments.file_description_id IS 'References file_descriptions table for file metadata';
COMMENT ON COLUMN log_attachments.file_name IS 'Original filename for display purposes';

-- ============================================================================
-- MIGRATION COMPLETE - FILE DESCRIPTIONS
-- ============================================================================

DO $$
BEGIN
  RAISE NOTICE 'File descriptions migration completed successfully!';
  RAISE NOTICE 'Created table: file_descriptions';
  RAISE NOTICE 'Updated table: log_attachments (added file_description_id and file_name columns)';
  RAISE NOTICE 'Created RLS policies for file_descriptions';
  RAISE NOTICE 'Created indexes for performance optimization';
END $$;
