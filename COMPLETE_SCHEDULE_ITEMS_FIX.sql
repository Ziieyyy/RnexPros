-- Complete fix for schedule_items table
-- Run this in Supabase SQL Editor

-- Step 1: Drop and recreate the table with correct schema
DROP TABLE IF EXISTS schedule_items CASCADE;

CREATE TABLE schedule_items (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'in-progress', 'completed')),
  assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Step 2: Enable RLS
ALTER TABLE schedule_items ENABLE ROW LEVEL SECURITY;

-- Step 3: Create simple, permissive RLS policies
DROP POLICY IF EXISTS "authenticated_users_can_view_schedule_items" ON schedule_items;
DROP POLICY IF EXISTS "authenticated_users_can_create_schedule_items" ON schedule_items;
DROP POLICY IF EXISTS "authenticated_users_can_update_schedule_items" ON schedule_items;
DROP POLICY IF EXISTS "authenticated_users_can_delete_schedule_items" ON schedule_items;

-- Allow all authenticated users to view schedule items
CREATE POLICY "authenticated_users_can_view_schedule_items" ON schedule_items
FOR SELECT TO authenticated
USING (true);

-- Allow all authenticated users to create schedule items
CREATE POLICY "authenticated_users_can_create_schedule_items" ON schedule_items
FOR INSERT TO authenticated
WITH CHECK (true);

-- Allow all authenticated users to update schedule items
CREATE POLICY "authenticated_users_can_update_schedule_items" ON schedule_items
FOR UPDATE TO authenticated
USING (true)
WITH CHECK (true);

-- Allow all authenticated users to delete schedule items
CREATE POLICY "authenticated_users_can_delete_schedule_items" ON schedule_items
FOR DELETE TO authenticated
USING (true);

-- Step 4: Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_schedule_items_job_id ON schedule_items(job_id);
CREATE INDEX IF NOT EXISTS idx_schedule_items_dates ON schedule_items(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_schedule_items_status ON schedule_items(status);
CREATE INDEX IF NOT EXISTS idx_schedule_items_assigned_to ON schedule_items(assigned_to);
CREATE INDEX IF NOT EXISTS idx_schedule_items_created_by ON schedule_items(created_by);

-- Step 5: Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_schedule_items_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_schedule_items_updated_at_trigger ON schedule_items;
CREATE TRIGGER update_schedule_items_updated_at_trigger
  BEFORE UPDATE ON schedule_items
  FOR EACH ROW
  EXECUTE FUNCTION update_schedule_items_updated_at();

-- Step 6: Verify the table structure
SELECT 
  column_name, 
  data_type, 
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'schedule_items'
ORDER BY ordinal_position;

-- Step 7: Test insert (this should work)
-- Uncomment the lines below to test
-- INSERT INTO schedule_items (job_id, title, start_date, end_date, status)
-- VALUES (
--   (SELECT id FROM jobs LIMIT 1),
--   'Test Task',
--   CURRENT_DATE,
--   CURRENT_DATE + INTERVAL '7 days',
--   'pending'
-- );

-- Success message
DO $$
BEGIN
  RAISE NOTICE '✅ schedule_items table is ready!';
  RAISE NOTICE '✅ RLS policies created';
  RAISE NOTICE '✅ Indexes created';
  RAISE NOTICE '✅ Triggers created';
  RAISE NOTICE '';
  RAISE NOTICE '🚀 You can now create schedule items from the app!';
END $$;
