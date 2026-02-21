-- Helper script to assign users to jobs
-- Use this to ensure users can see projects on the dashboard

-- ============================================================================
-- OPTION 1: Check current job assignments
-- ============================================================================
-- Run this first to see who is assigned to what

SELECT 
  u.name as user_name,
  u.role as user_role,
  j.title as job_title,
  jm.role as job_role,
  jm.assigned_at
FROM job_members jm
JOIN users u ON u.id = jm.user_id
JOIN jobs j ON j.id = jm.job_id
ORDER BY u.name, j.title;

-- ============================================================================
-- OPTION 2: Find users NOT assigned to any jobs
-- ============================================================================
-- These users will see empty dashboard

SELECT 
  u.id,
  u.name,
  u.role,
  u.email
FROM users u
WHERE u.role != 'Main-Contractor' -- Main-Contractors don't need assignments
  AND NOT EXISTS (
    SELECT 1 FROM job_members jm
    WHERE jm.user_id = u.id
  )
ORDER BY u.name;

-- ============================================================================
-- OPTION 3: Assign a specific user to a specific job
-- ============================================================================
-- Replace the UUIDs with actual values from your database

-- Example: Assign John (Project Coordinator) to Project Alpha
INSERT INTO job_members (job_id, user_id, role, assigned_by)
VALUES (
  'job-uuid-here',           -- Replace with actual job ID
  'user-uuid-here',          -- Replace with actual user ID
  'Project Coordinator',     -- User's role in this job
  (SELECT id FROM users WHERE role = 'Main-Contractor' LIMIT 1) -- Assigned by first Main-Contractor
)
ON CONFLICT (job_id, user_id) DO NOTHING;

-- ============================================================================
-- OPTION 4: Assign a user to ALL existing jobs
-- ============================================================================
-- Useful when a user should have access to all projects

-- Replace 'user-uuid-here' with the actual user ID
INSERT INTO job_members (job_id, user_id, role, assigned_by)
SELECT 
  j.id as job_id,
  'user-uuid-here' as user_id,
  (SELECT role FROM users WHERE id = 'user-uuid-here') as role,
  (SELECT id FROM users WHERE role = 'Main-Contractor' LIMIT 1) as assigned_by
FROM jobs j
ON CONFLICT (job_id, user_id) DO NOTHING;

-- ============================================================================
-- OPTION 5: Assign ALL users to a specific job
-- ============================================================================
-- Useful when creating a new job that everyone should see

-- Replace 'job-uuid-here' with the actual job ID
INSERT INTO job_members (job_id, user_id, role, assigned_by)
SELECT 
  'job-uuid-here' as job_id,
  u.id as user_id,
  u.role,
  (SELECT id FROM users WHERE role = 'Main-Contractor' LIMIT 1) as assigned_by
FROM users u
WHERE u.role != 'Main-Contractor' -- Main-Contractors already have access
ON CONFLICT (job_id, user_id) DO NOTHING;

-- ============================================================================
-- OPTION 6: Bulk assign ALL users to ALL jobs (TESTING ONLY)
-- ============================================================================
-- WARNING: This gives everyone access to everything
-- Only use for initial setup or testing environments

INSERT INTO job_members (job_id, user_id, role, assigned_by)
SELECT 
  j.id as job_id,
  u.id as user_id,
  u.role,
  (SELECT id FROM users WHERE role = 'Main-Contractor' LIMIT 1) as assigned_by
FROM jobs j
CROSS JOIN users u
WHERE u.role != 'Main-Contractor' -- Main-Contractors already have global access
ON CONFLICT (job_id, user_id) DO NOTHING;

-- ============================================================================
-- OPTION 7: Remove a user from a job
-- ============================================================================
-- Use this to revoke access

-- Replace with actual UUIDs
DELETE FROM job_members
WHERE job_id = 'job-uuid-here'
  AND user_id = 'user-uuid-here';

-- ============================================================================
-- OPTION 8: Remove a user from ALL jobs
-- ============================================================================
-- Use this when a user should no longer have access to any projects

-- Replace with actual user UUID
DELETE FROM job_members
WHERE user_id = 'user-uuid-here';

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Count assignments per user
SELECT 
  u.name,
  u.role,
  COUNT(jm.id) as assigned_jobs_count
FROM users u
LEFT JOIN job_members jm ON jm.user_id = u.id
WHERE u.role != 'Main-Contractor'
GROUP BY u.id, u.name, u.role
ORDER BY assigned_jobs_count DESC, u.name;

-- Count members per job
SELECT 
  j.title,
  j.status,
  COUNT(jm.id) as assigned_users_count
FROM jobs j
LEFT JOIN job_members jm ON jm.job_id = j.id
GROUP BY j.id, j.title, j.status
ORDER BY assigned_users_count DESC, j.title;

-- Find jobs with no assigned users (except Main-Contractors who have implicit access)
SELECT 
  j.id,
  j.title,
  j.status,
  j.client
FROM jobs j
WHERE NOT EXISTS (
  SELECT 1 FROM job_members jm
  WHERE jm.job_id = j.id
)
ORDER BY j.created_at DESC;

-- ============================================================================
-- EXAMPLE: Complete workflow for a new project
-- ============================================================================

-- Step 1: Create a new job (Main-Contractor creates it)
-- The trigger will automatically assign the creator

-- Step 2: Assign team members to the job
-- Replace UUIDs with actual values
/*
INSERT INTO job_members (job_id, user_id, role, assigned_by)
VALUES 
  ('new-job-uuid', 'project-coordinator-uuid', 'Project Coordinator', 'main-contractor-uuid'),
  ('new-job-uuid', 'subcontractor-1-uuid', 'Sub-Contractor', 'main-contractor-uuid'),
  ('new-job-uuid', 'subcontractor-2-uuid', 'Sub-Contractor', 'main-contractor-uuid'),
  ('new-job-uuid', 'client-uuid', 'Client', 'main-contractor-uuid')
ON CONFLICT (job_id, user_id) DO NOTHING;
*/

-- Step 3: Verify assignments
/*
SELECT 
  u.name,
  u.role,
  jm.assigned_at
FROM job_members jm
JOIN users u ON u.id = jm.user_id
WHERE jm.job_id = 'new-job-uuid'
ORDER BY jm.assigned_at;
*/
