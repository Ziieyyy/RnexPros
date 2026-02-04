-- Critical RLS Update for RNEXPRO (Strict DFD Enforcement)

-- Enable UUID extension if not exists
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Daily Logs: Add strict DFD Columns
ALTER TABLE daily_logs 
ADD COLUMN IF NOT EXISTS work_done TEXT,
ADD COLUMN IF NOT EXISTS work_pending TEXT,
ADD COLUMN IF NOT EXISTS progress_status VARCHAR(50); -- 'On Track', 'Delayed'

-- DATA MIGRATION: Standardize log_type
UPDATE daily_logs SET log_type = 'subcon' WHERE log_type = 'sub-contractor';
-- Ensure 'general' logs are either kept or migrated. We will keep them compatible with 'general' policy but new ones will be strict.

-- 2. RESET DAILY LOGS RLS
DROP POLICY IF EXISTS "Roles can view logs based on type" ON daily_logs;
DROP POLICY IF EXISTS "Users can create their own daily logs" ON daily_logs;
DROP POLICY IF EXISTS "Users can update their own daily logs" ON daily_logs;
DROP POLICY IF EXISTS "Sub-Contractors can create sub-contractor logs" ON daily_logs;
DROP POLICY IF EXISTS "Project Coordinators can create client logs" ON daily_logs;
DROP POLICY IF EXISTS "Strict View Policy" ON daily_logs;
DROP POLICY IF EXISTS "Strict Create Policy" ON daily_logs;
DROP POLICY IF EXISTS "Strict Update Policy" ON daily_logs;

-- VIEW POLICY
CREATE POLICY "Strict View Policy" ON daily_logs
FOR SELECT TO authenticated
USING (
  -- 1. Sub-Contractor: Can view OWN logs (type='subcon')
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Sub-Contractor' 
    AND auth.uid() = user_id 
    AND log_type = 'subcon'
  )
  OR
  -- 2. Project Coordinator: Can view ALL 'subcon' logs AND 'client' logs
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator'
    AND log_type IN ('subcon', 'client')
  )
  OR
  -- 3. Main-Contractor: Can view ALL logs
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  )
  OR
  -- 4. Client: Can view 'client' logs ONLY
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Client'
    AND log_type = 'client'
  )
);

-- CREATE POLICY
CREATE POLICY "Strict Create Policy" ON daily_logs
FOR INSERT TO authenticated
WITH CHECK (
  -- 1. Sub-Contractor: Create 'subcon' type only
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Sub-Contractor'
    AND log_type = 'subcon'
    AND auth.uid() = user_id
  )
  OR
  -- 2. Project Coordinator: Create 'client' type only
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator'
    AND log_type = 'client'
    AND auth.uid() = user_id
  )
);

-- UPDATE POLICY
CREATE POLICY "Strict Update Policy" ON daily_logs
FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

-- 3. Log Comments Strict RLS
DROP POLICY IF EXISTS "Roles can view comments based on log access" ON log_comments;
DROP POLICY IF EXISTS "Users can comment on accessible logs" ON log_comments;
DROP POLICY IF EXISTS "Strict Comment View Policy" ON log_comments;
DROP POLICY IF EXISTS "Strict Comment Create Policy" ON log_comments;

CREATE POLICY "Strict Comment View Policy" ON log_comments
FOR SELECT TO authenticated
USING (
   EXISTS (
      SELECT 1 FROM daily_logs dl
      WHERE dl.id = log_comments.log_id
      AND (
         -- Client
         ((SELECT role FROM users WHERE id = auth.uid()) = 'Client' AND dl.log_type = 'client')
         OR
         -- Main-Contractor
         ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor')
         OR
         -- Project Coordinator
         ((SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator')
         OR
         -- Sub-Contractor (Own logs only)
         ((SELECT role FROM users WHERE id = auth.uid()) = 'Sub-Contractor' AND dl.user_id = auth.uid())
      )
   )
);

CREATE POLICY "Strict Comment Create Policy" ON log_comments
FOR INSERT TO authenticated
WITH CHECK (
   EXISTS (
      SELECT 1 FROM daily_logs dl
      WHERE dl.id = log_comments.log_id
      AND (
         -- Client: Can comment on Client Logs
         ((SELECT role FROM users WHERE id = auth.uid()) = 'Client' AND dl.log_type = 'client')
      )
   )
);
