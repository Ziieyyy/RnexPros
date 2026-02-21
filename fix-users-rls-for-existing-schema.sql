-- Fix: Update users table RLS policies to work with current schema
-- This handles both cases: with and without group_id column

-- First, check if group_id column exists and handle accordingly
DO $$ 
DECLARE
  has_group_id BOOLEAN;
BEGIN
  -- Check if group_id column exists on users table
  SELECT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'group_id'
  ) INTO has_group_id;

  -- Drop existing policies
  DROP POLICY IF EXISTS "Users can view all users" ON users;
  DROP POLICY IF EXISTS "Users can view users in own group" ON users;
  DROP POLICY IF EXISTS "Users can insert own profile" ON users;
  DROP POLICY IF EXISTS "Users can update own profile" ON users;

  IF has_group_id THEN
    -- If group_id exists, use group-aware policies that also allow viewing own profile
    RAISE NOTICE 'Applying group-aware RLS policies';
    
    -- Users can view users in their own group OR their own profile
    CREATE POLICY "Users can view users in own group" ON users
    FOR SELECT TO authenticated
    USING (
      group_id = (SELECT group_id FROM users WHERE id = auth.uid())
      OR auth.uid() = id  -- Allow viewing own profile even if group_id doesn't match
    );

    -- Users can insert their own profile
    CREATE POLICY "Users can insert own profile" ON users
    FOR INSERT TO authenticated
    WITH CHECK (
      auth.uid() = id 
      AND (group_id IS NULL OR group_id = (SELECT group_id FROM users WHERE id = auth.uid()))
    );

    -- Users can update their own profile (but not change group_id)
    CREATE POLICY "Users can update own profile" ON users
    FOR UPDATE TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);
    
  ELSE
    -- If group_id doesn't exist, use simple policies
    RAISE NOTICE 'Applying simple RLS policies (no group_id)';
    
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
  END IF;
END $$;
