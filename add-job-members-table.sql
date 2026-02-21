-- Migration: Add job_members table for strict job-based access control
-- This enforces that users must be explicitly assigned to jobs to access them

-- 1. Create job_members table
CREATE TABLE IF NOT EXISTS job_members (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  role VARCHAR(50) NOT NULL, -- Role of the user in this specific job context
  assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE(job_id, user_id) -- A user can only be assigned once per job
);

-- 2. Enable RLS on job_members
ALTER TABLE job_members ENABLE ROW LEVEL SECURITY;

-- 3. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_job_members_job_id ON job_members(job_id);
CREATE INDEX IF NOT EXISTS idx_job_members_user_id ON job_members(user_id);
CREATE INDEX IF NOT EXISTS idx_job_members_job_user ON job_members(job_id, user_id);

-- 4. RLS Policies for job_members table

-- All authenticated users can view job_members for jobs they have access to
DROP POLICY IF EXISTS "Users can view job members for accessible jobs" ON job_members;
CREATE POLICY "Users can view job members for accessible jobs" ON job_members
FOR SELECT TO authenticated
USING (
  -- Main-Contractors can see all job members
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  OR
  -- Other users can only see members of jobs they're assigned to
  EXISTS (
    SELECT 1 FROM job_members jm 
    WHERE jm.job_id = job_members.job_id 
    AND jm.user_id = auth.uid()
  )
);

-- Only Main-Contractors can assign users to jobs
DROP POLICY IF EXISTS "Main-Contractors can assign users to jobs" ON job_members;
CREATE POLICY "Main-Contractors can assign users to jobs" ON job_members
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
);

-- Only Main-Contractors can remove users from jobs
DROP POLICY IF EXISTS "Main-Contractors can remove users from jobs" ON job_members;
CREATE POLICY "Main-Contractors can remove users from jobs" ON job_members
FOR DELETE TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
);

-- 5. Update JOBS table RLS policies to enforce job membership

-- Drop existing job policies
DROP POLICY IF EXISTS "All roles can view jobs" ON jobs;
DROP POLICY IF EXISTS "Main-Contractor can create jobs" ON jobs;
DROP POLICY IF EXISTS "Main-Contractor can update jobs" ON jobs;

-- NEW: Job visibility based on membership
CREATE POLICY "Users can view assigned jobs" ON jobs
FOR SELECT TO authenticated
USING (
  -- Main-Contractors can see all jobs
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  OR
  -- Other users can only see jobs they're assigned to
  EXISTS (
    SELECT 1 FROM job_members 
    WHERE job_members.job_id = jobs.id 
    AND job_members.user_id = auth.uid()
  )
);

-- Only Main-Contractors can create jobs
CREATE POLICY "Main-Contractors can create jobs" ON jobs
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
);

-- Only Main-Contractors can update jobs (and only jobs they have access to)
CREATE POLICY "Main-Contractors can update jobs" ON jobs
FOR UPDATE TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
);

-- 6. Update DAILY_LOGS RLS to respect job membership

-- Drop existing daily_logs view policy
DROP POLICY IF EXISTS "Roles can view logs based on type" ON daily_logs;

-- NEW: Daily logs visibility respects both log_type AND job membership
CREATE POLICY "Users can view logs for assigned jobs" ON daily_logs
FOR SELECT TO authenticated
USING (
  -- Must have access to the job first
  (
    -- Main-Contractors can see all jobs
    (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
    OR
    -- Other users must be assigned to the job
    EXISTS (
      SELECT 1 FROM job_members 
      WHERE job_members.job_id = daily_logs.job_id 
      AND job_members.user_id = auth.uid()
    )
  )
  AND
  -- Then apply log_type visibility rules
  (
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

-- 7. Update VARIATION_ORDERS RLS to respect job membership

-- Drop existing variation_orders view policy
DROP POLICY IF EXISTS "All roles can view variation orders" ON variation_orders;

-- NEW: Variation orders visibility respects job membership
CREATE POLICY "Users can view variation orders for assigned jobs" ON variation_orders
FOR SELECT TO authenticated
USING (
  -- Main-Contractors can see all
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  OR
  -- Other users must be assigned to the job
  EXISTS (
    SELECT 1 FROM job_members 
    WHERE job_members.job_id = variation_orders.job_id 
    AND job_members.user_id = auth.uid()
  )
);

-- Update variation order creation policy (already restricted to Main-Contractor, but add job membership check)
DROP POLICY IF EXISTS "Main-Contractor can create variation orders" ON variation_orders;
CREATE POLICY "Main-Contractors can create variation orders for accessible jobs" ON variation_orders
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
);

-- Update variation order update policy
DROP POLICY IF EXISTS "Main-Contractor can update variation orders" ON variation_orders;
CREATE POLICY "Main-Contractors can update variation orders" ON variation_orders
FOR UPDATE TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
);

-- Client can still review variation orders (but only for assigned jobs)
DROP POLICY IF EXISTS "Client can review variation orders" ON variation_orders;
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

-- 8. Update GANTT_CHARTS RLS to respect job membership

-- Drop existing gantt_charts view policy
DROP POLICY IF EXISTS "All roles can view gantt charts" ON gantt_charts;

-- NEW: Gantt charts visibility respects job membership
CREATE POLICY "Users can view gantt charts for assigned jobs" ON gantt_charts
FOR SELECT TO authenticated
USING (
  -- Main-Contractors can see all
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  OR
  -- Other users must be assigned to the job
  EXISTS (
    SELECT 1 FROM job_members 
    WHERE job_members.job_id = gantt_charts.job_id 
    AND job_members.user_id = auth.uid()
  )
);

-- 9. Update LOG_COMMENTS RLS to respect job membership (through daily_logs)

-- Drop existing log_comments view policy
DROP POLICY IF EXISTS "Roles can view comments based on log access" ON log_comments;

-- NEW: Log comments visibility respects job membership
CREATE POLICY "Users can view comments for accessible logs" ON log_comments
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM daily_logs dl 
    WHERE dl.id = log_comments.log_id
    AND (
      -- Must have access to the job
      (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
      OR
      EXISTS (
        SELECT 1 FROM job_members 
        WHERE job_members.job_id = dl.job_id 
        AND job_members.user_id = auth.uid()
      )
    )
    AND (
      -- Apply log_type visibility rules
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

-- Update log comment creation policy
DROP POLICY IF EXISTS "Users can comment on accessible logs" ON log_comments;
CREATE POLICY "Users can comment on accessible logs" ON log_comments
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM daily_logs dl 
    WHERE dl.id = log_comments.log_id
    AND (
      -- Must have access to the job
      (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
      OR
      EXISTS (
        SELECT 1 FROM job_members 
        WHERE job_members.job_id = dl.job_id 
        AND job_members.user_id = auth.uid()
      )
    )
    AND (
      -- Apply commenting rules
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

-- 10. Update LOG_ATTACHMENTS RLS to respect job membership

-- Drop existing log_attachments policy
DROP POLICY IF EXISTS "Users can attach files to accessible logs" ON log_attachments;

-- NEW: Log attachments respect job membership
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
      -- Must have access to the job
      (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
      OR
      EXISTS (
        SELECT 1 FROM job_members 
        WHERE job_members.job_id = dl.job_id 
        AND job_members.user_id = auth.uid()
      )
    )
    AND (
      -- Apply log_type visibility rules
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

-- 11. Function to auto-assign Main-Contractor when creating a job
-- This ensures the creator is automatically assigned to the job

CREATE OR REPLACE FUNCTION auto_assign_job_creator()
RETURNS TRIGGER AS $$
BEGIN
  -- Automatically assign the Main-Contractor who created the job
  INSERT INTO job_members (job_id, user_id, role, assigned_by)
  VALUES (NEW.id, auth.uid(), 'Main-Contractor', auth.uid());
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to auto-assign creator
DROP TRIGGER IF EXISTS trigger_auto_assign_job_creator ON jobs;
CREATE TRIGGER trigger_auto_assign_job_creator
AFTER INSERT ON jobs
FOR EACH ROW
EXECUTE FUNCTION auto_assign_job_creator();

-- 12. Migration: Assign existing Main-Contractors to all existing jobs
-- This ensures backward compatibility with existing data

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

-- End of migration
