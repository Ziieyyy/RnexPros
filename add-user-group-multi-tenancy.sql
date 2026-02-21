-- Migration: Add user_group table and group_id columns for multi-tenancy
-- Requirements: 15.1, 15.2
-- Description: This migration adds support for group-based multi-tenancy by creating
--              a user_group table and adding group_id foreign keys to users, jobs, and vendor tables.

-- 1. Create user_group table
CREATE TABLE IF NOT EXISTS user_group (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Add group_id column to users table
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES user_group(id) ON DELETE CASCADE;

-- 3. Add group_id column to jobs table
ALTER TABLE jobs 
ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES user_group(id) ON DELETE CASCADE;

-- 4. Add group_id column to vendor table (if it exists)
-- Note: vendor table may not exist yet, so we check first
DO $$ 
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'vendor') THEN
    ALTER TABLE vendor 
    ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES user_group(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 5. Create indexes on group_id columns for performance
CREATE INDEX IF NOT EXISTS idx_users_group_id ON users(group_id);
CREATE INDEX IF NOT EXISTS idx_jobs_group_id ON jobs(group_id);

-- Create index on vendor table if it exists
DO $$ 
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'vendor') THEN
    CREATE INDEX IF NOT EXISTS idx_vendor_group_id ON vendor(group_id);
  END IF;
END $$;

-- 6. Enable Row Level Security on user_group table
ALTER TABLE user_group ENABLE ROW LEVEL SECURITY;

-- 7. Create RLS policies for user_group table
-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own group" ON user_group;
DROP POLICY IF EXISTS "System can insert groups" ON user_group;

-- Users can view their own group only
CREATE POLICY "Users can view their own group" ON user_group
FOR SELECT TO authenticated
USING (
  id IN (SELECT group_id FROM users WHERE id = auth.uid())
);

-- Only authenticated users can insert groups (for initial setup)
-- In production, this should be restricted to admin users
CREATE POLICY "System can insert groups" ON user_group
FOR INSERT TO authenticated
WITH CHECK (true);

-- 8. Create a default group for existing data (if needed)
-- This ensures existing users and jobs have a group_id
DO $$ 
DECLARE
  default_group_id UUID;
BEGIN
  -- Check if there are any users without a group_id
  IF EXISTS (SELECT 1 FROM users WHERE group_id IS NULL) THEN
    -- Create a default group
    INSERT INTO user_group (name) 
    VALUES ('Default Organization')
    RETURNING id INTO default_group_id;
    
    -- Update existing users to use the default group
    UPDATE users 
    SET group_id = default_group_id 
    WHERE group_id IS NULL;
    
    -- Update existing jobs to use the default group
    UPDATE jobs 
    SET group_id = default_group_id 
    WHERE group_id IS NULL;
    
    -- Update existing vendors to use the default group (if vendor table exists)
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'vendor') THEN
      UPDATE vendor 
      SET group_id = default_group_id 
      WHERE group_id IS NULL;
    END IF;
  END IF;
END $$;

-- 9. Make group_id NOT NULL after setting default values
-- This ensures all future records must have a group_id
ALTER TABLE users 
ALTER COLUMN group_id SET NOT NULL;

ALTER TABLE jobs 
ALTER COLUMN group_id SET NOT NULL;

-- Set NOT NULL on vendor table if it exists
DO $$ 
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'vendor') THEN
    ALTER TABLE vendor 
    ALTER COLUMN group_id SET NOT NULL;
  END IF;
END $$;

-- 10. Create a function to automatically set group_id on insert
-- This function will be used by triggers to auto-set group_id from the current user's group
CREATE OR REPLACE FUNCTION set_group_id_from_user()
RETURNS TRIGGER AS $$
BEGIN
  -- Set group_id from the current user's group_id
  IF NEW.group_id IS NULL THEN
    NEW.group_id := (SELECT group_id FROM users WHERE id = auth.uid());
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 11. Create triggers to auto-set group_id on insert
-- Trigger for jobs table
DROP TRIGGER IF EXISTS set_jobs_group_id ON jobs;
CREATE TRIGGER set_jobs_group_id
  BEFORE INSERT ON jobs
  FOR EACH ROW
  EXECUTE FUNCTION set_group_id_from_user();

-- Trigger for vendor table (if it exists)
DO $$ 
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'vendor') THEN
    DROP TRIGGER IF EXISTS set_vendor_group_id ON vendor;
    CREATE TRIGGER set_vendor_group_id
      BEFORE INSERT ON vendor
      FOR EACH ROW
      EXECUTE FUNCTION set_group_id_from_user();
  END IF;
END $$;

-- 12. Update existing RLS policies to include group_id filtering
-- Note: The actual RLS policy updates will be done in task 21.2
-- This migration only adds the schema changes

-- Migration complete
-- Next steps: Run task 21.2 to update RLS policies for group isolation
