-- ============================================================================
-- HOTFIX: Fix log_type values in RLS policies
-- ============================================================================
-- 
-- PROBLEM: The RLS policies used 'subcon' and 'client' but the frontend
--          actually stores 'subcon_log' and 'client_log' in the database.
--          This caused non-Main-Contractor users to see ZERO daily logs.
--
-- RUN THIS in Supabase SQL Editor to fix the issue immediately.
-- ============================================================================

-- Drop the broken policies
DROP POLICY IF EXISTS "rls_daily_logs_select" ON daily_logs;
DROP POLICY IF EXISTS "rls_daily_logs_insert" ON daily_logs;
DROP POLICY IF EXISTS "rls_log_comments_select" ON log_comments;
DROP POLICY IF EXISTS "rls_log_comments_insert" ON log_comments;

-- ============================================================================
-- FIX 1: daily_logs SELECT — uses 'subcon_log' and 'client_log'
-- ============================================================================
CREATE POLICY "rls_daily_logs_select"
ON daily_logs FOR SELECT TO authenticated
USING (
  -- Gate 1: Job membership check
  (
    get_my_role() = 'Main-Contractor'
    OR
    is_member_of_job(job_id)
  )
  AND
  -- Gate 2: Log type visibility rules
  -- Frontend uses 'subcon_log' and 'client_log' values
  (
    -- Main-Contractor sees ALL log types
    get_my_role() = 'Main-Contractor'
    OR
    -- Project Coordinator: subcon + client logs
    (get_my_role() = 'Project Coordinator' AND log_type IN ('subcon_log', 'client_log', 'general'))
    OR
    -- Sub-Contractor: own subcon logs only
    (get_my_role() = 'Sub-Contractor' AND log_type = 'subcon_log' AND user_id = auth.uid())
    OR
    -- Client: client logs ONLY (NO internal/subcon logs)
    (get_my_role() = 'Client' AND log_type = 'client_log')
    OR
    -- General logs visible to assigned members
    log_type = 'general'
  )
);

-- ============================================================================
-- FIX 2: daily_logs INSERT — uses 'subcon_log' and 'client_log'
-- ============================================================================
CREATE POLICY "rls_daily_logs_insert"
ON daily_logs FOR INSERT TO authenticated
WITH CHECK (
  -- Must be assigned to the job
  is_member_of_job(job_id)
  AND
  -- Must be the log owner
  auth.uid() = user_id
  AND
  -- Role-based log_type creation rules
  (
    -- Sub-Contractor creates 'subcon_log' logs
    (get_my_role() = 'Sub-Contractor' AND log_type = 'subcon_log')
    OR
    -- Project Coordinator creates 'client_log' logs
    (get_my_role() = 'Project Coordinator' AND log_type = 'client_log')
    OR
    -- Main-Contractor can create any log type
    get_my_role() = 'Main-Contractor'
  )
);

-- ============================================================================
-- FIX 3: log_comments SELECT — uses 'subcon_log' and 'client_log'
-- ============================================================================
CREATE POLICY "rls_log_comments_select"
ON log_comments FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM daily_logs dl
    WHERE dl.id = log_comments.log_id
    AND (
      get_my_role() = 'Main-Contractor'
      OR
      is_member_of_job(dl.job_id)
    )
    AND (
      get_my_role() = 'Main-Contractor'
      OR (get_my_role() = 'Project Coordinator' AND dl.log_type IN ('subcon_log', 'client_log', 'general'))
      OR (get_my_role() = 'Sub-Contractor' AND dl.log_type = 'subcon_log' AND dl.user_id = auth.uid())
      OR (get_my_role() = 'Client' AND dl.log_type = 'client_log')
      OR dl.log_type = 'general'
    )
  )
);

-- ============================================================================
-- FIX 4: log_comments INSERT — uses 'subcon_log' and 'client_log'
-- ============================================================================
CREATE POLICY "rls_log_comments_insert"
ON log_comments FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND
  EXISTS (
    SELECT 1 FROM daily_logs dl
    WHERE dl.id = log_comments.log_id
    AND is_member_of_job(dl.job_id)
    AND (
      (get_my_role() = 'Client' AND dl.log_type = 'client_log')
      OR get_my_role() = 'Main-Contractor'
      OR (get_my_role() = 'Project Coordinator' AND dl.log_type IN ('subcon_log', 'client_log', 'general'))
    )
  )
);

-- ============================================================================
-- FIX 5: file_descriptions TABLE DOES NOT EXIST — Create it first!
-- The DailyLogDetailPage JOIN query fails because this table is missing.
-- ============================================================================

-- Create the table
CREATE TABLE IF NOT EXISTS file_descriptions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  description TEXT,
  category VARCHAR(100),  -- e.g., 'photo', 'document', 'drawing'
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add columns to log_attachments if they don't exist
ALTER TABLE log_attachments 
  ADD COLUMN IF NOT EXISTS file_description_id UUID REFERENCES file_descriptions(id),
  ADD COLUMN IF NOT EXISTS file_name VARCHAR(255);

-- Enable RLS
ALTER TABLE file_descriptions ENABLE ROW LEVEL SECURITY;

-- Drop any old policies (safe if they don't exist)
DROP POLICY IF EXISTS "Users can view file descriptions for accessible logs" ON file_descriptions;
DROP POLICY IF EXISTS "Users can create file descriptions" ON file_descriptions;
DROP POLICY IF EXISTS "Users can update own file descriptions" ON file_descriptions;

-- SELECT: If user can see the parent log, they can see its descriptions
CREATE POLICY "rls_file_descriptions_select"
ON file_descriptions FOR SELECT TO authenticated
USING (
  created_by = auth.uid()
  OR
  EXISTS (
    SELECT 1 FROM log_attachments la
    JOIN daily_logs dl ON la.log_id = dl.id
    WHERE la.file_description_id = file_descriptions.id
    AND (
      get_my_role() = 'Main-Contractor'
      OR is_member_of_job(dl.job_id)
    )
  )
);

-- INSERT: Authenticated users can create descriptions for their uploads
CREATE POLICY "rls_file_descriptions_insert"
ON file_descriptions FOR INSERT TO authenticated
WITH CHECK (created_by = auth.uid());

-- UPDATE: Own descriptions only
CREATE POLICY "rls_file_descriptions_update"
ON file_descriptions FOR UPDATE TO authenticated
USING (created_by = auth.uid());

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_file_descriptions_created_by ON file_descriptions(created_by);
CREATE INDEX IF NOT EXISTS idx_log_attachments_file_description_id ON log_attachments(file_description_id);
CREATE INDEX IF NOT EXISTS idx_log_attachments_log_id ON log_attachments(log_id);

-- ============================================================================
-- FIX 6: Ensure public access on storage bucket for images
-- ============================================================================
UPDATE storage.buckets SET public = true WHERE id = 'attachments';

-- ============================================================================
-- VERIFY: These should return counts
-- ============================================================================
SELECT 'daily_logs' as tbl, COUNT(*) as count FROM daily_logs;
SELECT 'log_attachments' as tbl, COUNT(*) as count FROM log_attachments;
SELECT 'file_descriptions' as tbl, COUNT(*) as count FROM file_descriptions;

