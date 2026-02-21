-- Test if you can manually create a schedule item
-- Run this in Supabase SQL Editor to test

-- First, let's see if you have any jobs
SELECT id, title FROM jobs LIMIT 5;

-- Now try to insert a test schedule item
-- Replace 'YOUR_JOB_ID_HERE' with an actual job ID from above
INSERT INTO schedule_items (
  job_id,
  title,
  description,
  start_date,
  end_date,
  status
) VALUES (
  (SELECT id FROM jobs LIMIT 1), -- Uses first job
  'Manual Test Task',
  'Testing if insert works',
  CURRENT_DATE,
  CURRENT_DATE + INTERVAL '7 days',
  'pending'
) RETURNING *;

-- Check if it was created
SELECT * FROM schedule_items ORDER BY created_at DESC LIMIT 1;
