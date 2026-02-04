-- Supabase Database Schema for RNEXPRO Construction Management System

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. users table
CREATE TABLE IF NOT EXISTS users (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(50) DEFAULT 'Sub-Contractor', -- Updated to match required roles
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. schedules table
CREATE TABLE IF NOT EXISTS schedules (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  status VARCHAR(50) DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. jobs table
CREATE TABLE IF NOT EXISTS jobs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  schedule_id UUID REFERENCES schedules(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  client VARCHAR(255),
  location VARCHAR(500),
  start_date DATE,
  end_date DATE,
  status VARCHAR(50) DEFAULT 'pending',
  progress INTEGER DEFAULT 0,
  team_size INTEGER DEFAULT 0,
  total_logs INTEGER DEFAULT 0,
  last_log_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. daily_logs table
CREATE TABLE IF NOT EXISTS daily_logs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  date DATE NOT NULL,
  start_time TIME,
  end_time TIME,
  workers_on_site INTEGER,
  weather_condition VARCHAR(100),
  temperature VARCHAR(20),
  humidity VARCHAR(20),
  summary TEXT,
  safety_incident BOOLEAN DEFAULT FALSE,
  safety_details TEXT,
  work_items JSONB DEFAULT '[]',
  materials_used JSONB DEFAULT '[]',
  equipment JSONB DEFAULT '[]',
  issues JSONB DEFAULT '[]',
  safety_incidents JSONB DEFAULT '[]',
  photos JSONB DEFAULT '[]',
  status VARCHAR(50) DEFAULT 'draft',
  approved_by UUID REFERENCES users(id),
  approved_at TIMESTAMP WITH TIME ZONE,
  log_type VARCHAR(50) DEFAULT 'general', -- Added to differentiate log types
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. variation_orders table (Process 3)
CREATE TABLE IF NOT EXISTS variation_orders (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(50) DEFAULT 'pending', -- pending, accepted, rejected
  amount DECIMAL(10, 2),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. gantt_charts table (Process 6)
CREATE TABLE IF NOT EXISTS gantt_charts (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  data JSONB DEFAULT '{}', -- Stores gantt chart data
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. log_comments table - for commenting on logs
CREATE TABLE IF NOT EXISTS log_comments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  log_id UUID REFERENCES daily_logs(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  comment TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 8. log_attachments table
CREATE TABLE IF NOT EXISTS log_attachments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  log_id UUID REFERENCES daily_logs(id) ON DELETE CASCADE,
  file_url TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE variation_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE gantt_charts ENABLE ROW LEVEL SECURITY;
ALTER TABLE log_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE log_attachments ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view all users" ON users;
DROP POLICY IF EXISTS "Users can insert own profile" ON users;
DROP POLICY IF EXISTS "Users can update own profile" ON users;

-- Users can view all users
CREATE POLICY "Users can view all users" ON users
FOR SELECT TO authenticated
USING (true);

-- Only authenticated users can insert their own profile
CREATE POLICY "Users can insert own profile" ON users
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users can update own profile" ON users
FOR UPDATE TO authenticated
USING (auth.uid() = id);

-- SCHEDULES POLICIES (Process 5)
-- Drop existing policies if they exist
DROP POLICY IF EXISTS "All roles can view schedules" ON schedules;
DROP POLICY IF EXISTS "Main-Contractor can create schedules" ON schedules;
DROP POLICY IF EXISTS "Main-Contractor can update schedules" ON schedules;

-- All roles can view schedules
CREATE POLICY "All roles can view schedules" ON schedules
FOR SELECT TO authenticated
USING (true);

-- Only Main-Contractor can create schedules
CREATE POLICY "Main-Contractor can create schedules" ON schedules
FOR INSERT TO authenticated
WITH CHECK ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

-- Only Main-Contractor can update schedules
CREATE POLICY "Main-Contractor can update schedules" ON schedules
FOR UPDATE TO authenticated
USING ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

-- JOBS POLICIES (Process 4)
-- Drop existing policies if they exist
DROP POLICY IF EXISTS "All roles can view jobs" ON jobs;
DROP POLICY IF EXISTS "Main-Contractor can create jobs" ON jobs;
DROP POLICY IF EXISTS "Main-Contractor can update jobs" ON jobs;

-- All roles can view jobs
CREATE POLICY "All roles can view jobs" ON jobs
FOR SELECT TO authenticated
USING (true);

-- Only Main-Contractor can create jobs
CREATE POLICY "Main-Contractor can create jobs" ON jobs
FOR INSERT TO authenticated
WITH CHECK ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

-- Only Main-Contractor can update jobs
CREATE POLICY "Main-Contractor can update jobs" ON jobs
FOR UPDATE TO authenticated
USING ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

-- DAILY LOGS POLICIES (Process 1 & 2)
-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Roles can view logs based on type" ON daily_logs;
DROP POLICY IF EXISTS "Users can create their own daily logs" ON daily_logs;
DROP POLICY IF EXISTS "Users can update their own daily logs" ON daily_logs;
DROP POLICY IF EXISTS "Sub-Contractors can create sub-contractor logs" ON daily_logs;
DROP POLICY IF EXISTS "Project Coordinators can create client logs" ON daily_logs;

-- All roles can view logs based on type
CREATE POLICY "Roles can view logs based on type" ON daily_logs
FOR SELECT TO authenticated
USING (
  -- Everyone can see general logs
  log_type = 'general'
  OR 
  -- Sub-Contractor logs: visible to Project Coordinator and Main-Contractor
  (log_type = 'sub-contractor' AND 
   (SELECT role FROM users WHERE id = auth.uid()) IN ('Project Coordinator', 'Main-Contractor'))
  OR
  -- Client logs: visible to Client and Main-Contractor
  (log_type = 'client' AND 
   (SELECT role FROM users WHERE id = auth.uid()) IN ('Client', 'Main-Contractor'))
);

-- Users can create their own daily logs
CREATE POLICY "Users can create their own daily logs" ON daily_logs
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Users can update their own daily logs
CREATE POLICY "Users can update their own daily logs" ON daily_logs
FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

-- SUB-CONTRACTOR LOGS: Only Sub-Contractors can create these
CREATE POLICY "Sub-Contractors can create sub-contractor logs" ON daily_logs
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id AND 
         (SELECT role FROM users WHERE id = auth.uid()) = 'Sub-Contractor' AND
         log_type = 'sub-contractor');

-- CLIENT LOGS: Only Project Coordinators can create these
CREATE POLICY "Project Coordinators can create client logs" ON daily_logs
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id AND 
         (SELECT role FROM users WHERE id = auth.uid()) = 'Project Coordinator' AND
         log_type = 'client');

-- VARIATION ORDERS POLICIES (Process 3)
-- Drop existing policies if they exist
DROP POLICY IF EXISTS "All roles can view variation orders" ON variation_orders;
DROP POLICY IF EXISTS "Main-Contractor can create variation orders" ON variation_orders;
DROP POLICY IF EXISTS "Main-Contractor can update variation orders" ON variation_orders;
DROP POLICY IF EXISTS "Client can review variation orders" ON variation_orders;

-- All roles can view variation orders
CREATE POLICY "All roles can view variation orders" ON variation_orders
FOR SELECT TO authenticated
USING (true);

-- Only Main-Contractor can create variation orders
CREATE POLICY "Main-Contractor can create variation orders" ON variation_orders
FOR INSERT TO authenticated
WITH CHECK ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

-- Only Main-Contractor can update variation orders
CREATE POLICY "Main-Contractor can update variation orders" ON variation_orders
FOR UPDATE TO authenticated
USING ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

-- Only Client can review (accept/reject) variation orders
CREATE POLICY "Client can review variation orders" ON variation_orders
FOR UPDATE TO authenticated
USING ((SELECT role FROM users WHERE id = auth.uid()) = 'Client')
WITH CHECK (status IN ('accepted', 'rejected')); -- Only allow status changes to accepted/rejected

-- GANTT CHARTS POLICIES (Process 6)
-- Drop existing policies if they exist
DROP POLICY IF EXISTS "All roles can view gantt charts" ON gantt_charts;
DROP POLICY IF EXISTS "Main-Contractor can create gantt charts" ON gantt_charts;
DROP POLICY IF EXISTS "Main-Contractor can update gantt charts" ON gantt_charts;

-- All roles can view gantt charts
CREATE POLICY "All roles can view gantt charts" ON gantt_charts
FOR SELECT TO authenticated
USING (true);

-- Only Main-Contractor can create gantt charts
CREATE POLICY "Main-Contractor can create gantt charts" ON gantt_charts
FOR INSERT TO authenticated
WITH CHECK ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

-- Only Main-Contractor can update gantt charts
CREATE POLICY "Main-Contractor can update gantt charts" ON gantt_charts
FOR UPDATE TO authenticated
USING ((SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor');

-- LOG COMMENTS POLICIES
-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Roles can view comments based on log access" ON log_comments;

-- All roles can view comments based on log access
CREATE POLICY "Roles can view comments based on log access" ON log_comments
FOR SELECT TO authenticated
USING (
  -- Check if user can access the related log
  EXISTS (
    SELECT 1 FROM daily_logs dl WHERE dl.id = log_comments.log_id
    AND (
      -- Everyone can see comments on general logs
      dl.log_type = 'general'
      OR 
      -- Sub-Contractor logs: visible to Project Coordinator and Main-Contractor
      (dl.log_type = 'sub-contractor' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Project Coordinator', 'Main-Contractor'))
      OR
      -- Client logs: visible to Client and Main-Contractor
      (dl.log_type = 'client' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Client', 'Main-Contractor'))
    )
  )
);

-- Users can create comments on logs they can access
CREATE POLICY "Users can comment on accessible logs" ON log_comments
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM daily_logs dl WHERE dl.id = log_comments.log_id
    AND (
      -- Everyone can comment on general logs
      dl.log_type = 'general'
      OR 
      -- Sub-Contractor logs: Project Coordinator and Main-Contractor can comment
      (dl.log_type = 'sub-contractor' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Project Coordinator', 'Main-Contractor'))
      OR
      -- Client logs: Client and Main-Contractor can comment
      (dl.log_type = 'client' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Client', 'Main-Contractor'))
    )
  )
);

-- Users can update their own comments
CREATE POLICY "Users can update own comments" ON log_comments
FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

-- Users can delete their own comments
CREATE POLICY "Users can delete own comments" ON log_comments
FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- LOG ATTACHMENTS POLICIES
-- Users can attach files to logs they can access
CREATE POLICY "Users can attach files to accessible logs" ON log_attachments
FOR ALL TO authenticated
USING (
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
      (dl.log_type = 'sub-contractor' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Project Coordinator', 'Main-Contractor'))
      OR
      -- Client logs: Client and Main-Contractor can access
      (dl.log_type = 'client' AND 
       (SELECT role FROM users WHERE id = auth.uid()) IN ('Client', 'Main-Contractor'))
    )
  )
);