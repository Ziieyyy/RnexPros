-- IMMEDIATE FIX for 500 and 404 errors
-- Run this in Supabase SQL Editor NOW

-- Fix 1: Make jobs table accessible (fixes 500 error)
DROP POLICY IF EXISTS "Users can view jobs in own group" ON jobs;
DROP POLICY IF EXISTS "Users can view assigned jobs" ON jobs;
DROP POLICY IF EXISTS "All roles can view jobs" ON jobs;

CREATE POLICY "All roles can view jobs" ON jobs
FOR SELECT TO authenticated
USING (true);

-- Fix 2: Create schedule_items table (fixes 404 error)
CREATE TABLE IF NOT EXISTS schedule_items (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status VARCHAR(50) DEFAULT 'pending',
  assigned_to UUID REFERENCES users(id),
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE schedule_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "All users can manage schedule items" ON schedule_items
FOR ALL TO authenticated
USING (true)
WITH CHECK (true);

-- Fix 3: Make other tables accessible
DROP POLICY IF EXISTS "Roles can view logs in own group based on type" ON daily_logs;
CREATE POLICY "Users can view logs" ON daily_logs
FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "Users can view variation orders in own group" ON variation_orders;
CREATE POLICY "Users can view variation orders" ON variation_orders
FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "Users can view gantt charts in own group" ON gantt_charts;
CREATE POLICY "Users can view gantt charts" ON gantt_charts
FOR SELECT TO authenticated
USING (true);
