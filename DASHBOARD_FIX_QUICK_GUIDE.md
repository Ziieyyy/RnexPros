# Dashboard Fix - Quick Guide

## Problem
Dashboard showing "No projects have been created yet" even though projects exist.

## Cause
Users weren't assigned to jobs, so they couldn't see any projects.

## Solution
Updated dashboard to show projects based on job membership assignments.

## Quick Fix Steps

### 1. Apply Database Update
Run this SQL file in your database:
```bash
psql -U your_user -d your_database -f update-dashboard-function-job-membership.sql
```

Or in Supabase Dashboard:
- Go to SQL Editor
- Copy and run `update-dashboard-function-job-membership.sql`

### 2. Assign Users to Jobs

**Option A: Assign specific user to specific job**
```sql
INSERT INTO job_members (job_id, user_id, role, assigned_by)
VALUES (
  'job-uuid',
  'user-uuid',
  'Project Coordinator',
  'main-contractor-uuid'
);
```

**Option B: Quick fix - Assign all users to all jobs (for testing)**
```sql
INSERT INTO job_members (job_id, user_id, role, assigned_by)
SELECT 
  j.id, u.id, u.role,
  (SELECT id FROM users WHERE role = 'Main-Contractor' LIMIT 1)
FROM jobs j
CROSS JOIN users u
WHERE u.role != 'Main-Contractor'
ON CONFLICT (job_id, user_id) DO NOTHING;
```

### 3. Refresh Dashboard
- Log out and log back in
- Or click the "Refresh" button on dashboard

## How It Works Now

### Main-Contractors
✅ See ALL projects (no assignment needed)

### Other Roles (Project Coordinator, Sub-Contractor, Client)
✅ See ONLY assigned projects
❌ Don't see unassigned projects

## Check Assignments

See who is assigned to what:
```sql
SELECT 
  u.name as user_name,
  j.title as job_title,
  jm.assigned_at
FROM job_members jm
JOIN users u ON u.id = jm.user_id
JOIN jobs j ON j.id = jm.job_id
ORDER BY u.name;
```

Find users with no assignments:
```sql
SELECT u.name, u.role
FROM users u
WHERE u.role != 'Main-Contractor'
  AND NOT EXISTS (
    SELECT 1 FROM job_members jm WHERE jm.user_id = u.id
  );
```

## Files Changed
- ✅ `src/pages/DashboardPage.tsx` - Frontend updated
- ✅ `update-dashboard-function-job-membership.sql` - Database function updated
- 📝 `assign-users-to-jobs-helper.sql` - Helper queries for assignments

## Need More Help?
See `DASHBOARD_JOB_MEMBERSHIP_FIX.md` for complete documentation.
