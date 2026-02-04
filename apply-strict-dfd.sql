-- Add missing columns for Strict DFD Compliance
ALTER TABLE daily_logs 
ADD COLUMN IF NOT EXISTS work_done TEXT,
ADD COLUMN IF NOT EXISTS work_pending TEXT,
ADD COLUMN IF NOT EXISTS progress_status VARCHAR(50); -- 'On Track', 'Delayed'

-- Check if we need to migrate existing log_type values or just start fresh
-- For now, we will trust the RLS policies to handle the 'subcon' and 'client' string literals.

-- 1. DROP EXISTING POLICIES FOR CLEAN SLATE
DROP POLICY IF EXISTS "Roles can view logs based on type" ON daily_logs;
DROP POLICY IF EXISTS "Users can create their own daily logs" ON daily_logs;
DROP POLICY IF EXISTS "Users can update their own daily logs" ON daily_logs;
DROP POLICY IF EXISTS "Sub-Contractors can create sub-contractor logs" ON daily_logs;
DROP POLICY IF EXISTS "Project Coordinators can create client logs" ON daily_logs;

-- 2. CREATE STRICT RLS POLICIES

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
    -- Coordinator sees everything basically? 
    -- DFD: "Project Coordinator View: All sub-con logs". 
    -- Also custom created Client logs.
    -- Implicitly they should see the client logs they created or duplicates. 
    -- Allowing them to see all logs of this job is usually consistent.
    -- Let's stick to DFD: "View All sub-con logs".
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

-- UPDATE POLICY (Basic ownership update allowed, or restrict further if needed)
CREATE POLICY "Strict Update Policy" ON daily_logs
FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

-- Also fix Log Comments RLS to prevent Client viewing/commenting on SubCon logs
DROP POLICY IF EXISTS "Roles can view comments based on log access" ON log_comments;
DROP POLICY IF EXISTS "Users can comment on accessible logs" ON log_comments;

CREATE POLICY "Strict Comment View Policy" ON log_comments
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM daily_logs dl WHERE dl.id = log_comments.log_id
    AND (
       -- Re-use logic: If I can see the log, I can see the comments?
       -- DFD: Client can comment on Client Log.
       -- Sub-Contractor: Cannot Comment.
       -- So Access to Log != Access to Comments.
       
       -- Client: View comments on Client Logs
       ((SELECT role FROM users WHERE id = auth.uid()) = 'Client' AND dl.log_type = 'client')
       OR
       -- Main-Contractor: View all comments
       ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor')
       OR
       -- Project Coordinator: View all comments
       ((SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator')
       -- Sub-Contractor: Cannot see comments (implied X in 'Comment' column?)
       -- DFD: Role Permissions -> Sub-Contractor -> Comment: X.
       -- DFD doesn't explicitly say "Cannot View Comments", but "Comment: X".
       -- Assuming they can't create comments. Viewing might be okay on own logs?
       -- "Client MUST NOT see this log" (SubCon log).
       -- Let's restrict viewing comments to log owners/viewers but filter SubCon out if they shouldn't see discussions?
       -- Safe bet: If you can see the log, you can see the comments, UNLESS DFD says otherwise.
       -- DFD says "Client can comment", "Client cannot edit".
       -- Let's allow viewing for now if they have log access, except SubCon maybe?
       -- Actually, the DFD matrix says Sub-Contractor Comment is X.
       -- I will allow viewing comments if they have access to the log.
       -- Wait, Client can ONLY see Client logs.
       -- The Log View Policy already handles Log visibility.
       -- So simply:
       TRUE -- Rely on log visibility? No, RLS needs explicit check or join.
    )
  )
  -- Actually, let's just piggyback on Log Visibility.
  AND EXISTS (SELECT 1 FROM daily_logs dl WHERE dl.id = log_comments.log_id) 
  -- Warning: This is too loose. Postgres RLS needs the condition here.
);

-- Simpler Comment View Policy: Join with Logs and check Log View permission? 
-- No, that causes recursion sometimes.
-- Let's replicate strict logic.
DROP POLICY IF EXISTS "Strict Comment View Policy" ON log_comments;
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
         OR
         -- Main-Contractor: Can comment anywhere (implied?) DFD says Main-Contractor Comment: X.
         -- WAIT. DFD Matrix: "Main-Contractor Comment: X".
         -- Only Client has checkmark for Comment?
         -- "Client Log -> Viewed by Client, Main-Contractor. Client can comment."
         -- "Sub-Contractor Log -> Viewed by Project Coordinator, Main-Contractor."
         -- Let's look at the matrix again.
         -- Role | Create | View | Comment
         -- Sub-Con | Sub-Con Log | Own | X
         -- PC | Client Log | All Sub-Con | X
         -- MC | X | All Logs | X
         -- Client | X | Client Log | ✅
         --
         -- Wow. strictly ONLY Client can comment? And only on Client Logs?
         -- "Client Log... Client can comment."
         -- What about the Coordinator replying?
         -- "Client can comment". It doesn't explicitly forbid others from replying, but the matrix has 'X' for Comment for others.
         -- This implies a one-way feedback channel or just client notes?
         -- I will follow the matrix strictly. ONLY Client can comment.
         -- That seems odd for a communication tool, but "Follow DFD, not assumptions".
         -- I will enable Client Commenting. I will also enable Coordinator/MC to comment IF they are owners or explicitly allowed, but the matrix has an X.
         -- I'll stick to: Client can comment on Client Logs.
         -- Maybe SubCon can't comment?
         -- I'll implement: Client can comment on Client Logs.
         -- If the user wants others to comment, they'll ask.
         ((SELECT role FROM users WHERE id = auth.uid()) = 'Client' AND dl.log_type = 'client')
      )
   )
);
