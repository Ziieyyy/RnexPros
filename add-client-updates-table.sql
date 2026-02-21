-- Migration: Add client_updates table for Client-facing project updates
-- These updates appear in the Schedule calendar as dated events

-- 1. Create client_updates table
CREATE TABLE IF NOT EXISTS client_updates (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE NOT NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  update_date DATE NOT NULL,
  progress_status VARCHAR(50) NOT NULL, -- 'on_track', 'delayed', 'ahead', 'at_risk'
  executive_summary TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create client_update_photos table for photo attachments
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

-- 4. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_client_updates_job_id ON client_updates(job_id);
CREATE INDEX IF NOT EXISTS idx_client_updates_update_date ON client_updates(update_date);
CREATE INDEX IF NOT EXISTS idx_client_update_photos_update_id ON client_update_photos(update_id);

-- 5. RLS Policies for client_updates

-- Users can view client updates for jobs they're assigned to
DROP POLICY IF EXISTS "Users can view client updates for assigned jobs" ON client_updates;
CREATE POLICY "Users can view client updates for assigned jobs" ON client_updates
FOR SELECT TO authenticated
USING (
  -- Main-Contractors can see all
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  OR
  -- Other users must be assigned to the job
  EXISTS (
    SELECT 1 FROM job_members 
    WHERE job_members.job_id = client_updates.job_id 
    AND job_members.user_id = auth.uid()
  )
);

-- Only Main-Contractors and Project Coordinators can create client updates
DROP POLICY IF EXISTS "Authorized roles can create client updates" ON client_updates;
CREATE POLICY "Authorized roles can create client updates" ON client_updates
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) IN ('Main-Contractor', 'Project Coordinator')
  AND
  -- Must be assigned to the job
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

-- Only creators can update their client updates
DROP POLICY IF EXISTS "Creators can update their client updates" ON client_updates;
CREATE POLICY "Creators can update their client updates" ON client_updates
FOR UPDATE TO authenticated
USING (auth.uid() = created_by);

-- Only creators can delete their client updates
DROP POLICY IF EXISTS "Creators can delete their client updates" ON client_updates;
CREATE POLICY "Creators can delete their client updates" ON client_updates
FOR DELETE TO authenticated
USING (auth.uid() = created_by);

-- 6. RLS Policies for client_update_photos

-- Users can view photos for client updates they can access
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

-- Users can add photos to updates they created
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

-- Users can delete photos from updates they created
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
-- This combines schedule tasks, client updates, and other calendar events

CREATE OR REPLACE VIEW job_calendar_events AS
-- Client Updates as calendar events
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
FROM client_updates cu

UNION ALL

-- Future: Add other event types here
-- Example: Milestones, Extensions, etc.
SELECT 
  id,
  NULL as job_id, -- schedules table doesn't have job_id currently
  NULL as start_date,
  NULL as end_date,
  'schedule' as event_type,
  name as title,
  NULL as description,
  status,
  NULL as created_by,
  created_at
FROM schedules
WHERE FALSE; -- Placeholder until schedules are properly linked to jobs

-- 8. Grant access to the view
GRANT SELECT ON job_calendar_events TO authenticated;

-- 9. Function to get calendar events for a job and date range
CREATE OR REPLACE FUNCTION get_job_calendar_events(
  p_job_id UUID,
  p_start_date DATE,
  p_end_date DATE
)
RETURNS TABLE (
  id UUID,
  job_id UUID,
  start_date DATE,
  end_date DATE,
  event_type TEXT,
  title TEXT,
  description TEXT,
  status TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    jce.id,
    jce.job_id,
    jce.start_date,
    jce.end_date,
    jce.event_type,
    jce.title,
    jce.description,
    jce.status,
    jce.created_by,
    jce.created_at
  FROM job_calendar_events jce
  WHERE jce.job_id = p_job_id
    AND jce.start_date <= p_end_date
    AND jce.end_date >= p_start_date
  ORDER BY jce.start_date;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- End of migration
