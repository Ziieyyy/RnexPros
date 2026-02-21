-- Fix: Allow users to view their own profile even without group_id
-- This fixes the 400 error when new users sign up without a group_id

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view users in own group" ON users;
DROP POLICY IF EXISTS "Users can insert own profile" ON users;
DROP POLICY IF EXISTS "Users can update own profile" ON users;

-- Users can view users in their own group OR their own profile (even without group_id)
CREATE POLICY "Users can view users in own group" ON users
FOR SELECT TO authenticated
USING (
  group_id = get_user_group_id() 
  OR auth.uid() = id  -- Allow viewing own profile even without group_id
);

-- Users can insert their own profile (group_id can be NULL initially)
CREATE POLICY "Users can insert own profile" ON users
FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = id 
  AND (group_id IS NULL OR group_id = get_user_group_id())
);

-- Users can update their own profile (but not change group_id)
CREATE POLICY "Users can update own profile" ON users
FOR UPDATE TO authenticated
USING (
  auth.uid() = id 
  AND (group_id IS NULL OR group_id = get_user_group_id())
)
WITH CHECK (
  auth.uid() = id 
  AND (group_id IS NULL OR group_id = get_user_group_id())
);
