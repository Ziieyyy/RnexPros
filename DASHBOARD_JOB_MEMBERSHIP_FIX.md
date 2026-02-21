# Dashboard Job Membership Fix

## Problem
The dashboard was showing "No projects have been created yet" even when projects existed in the database. This was because the dashboard wasn't properly filtering projects based on job membership assignments.

## Root Cause
1. The dashboard was using generic queries that didn't respect job membership
2. The `get_dashboard_data()` database function wasn't filtering by job assignments
3. Users who weren't assigned to jobs couldn't see any projects, even if they existed

## Solution Overview
Updated both the frontend and backend to properly filter projects based on job membership:
- Main-Contractors see ALL projects
- Other roles (Project Coordinator, Sub-Contractor, Client) see ONLY projects they're assigned to

## Changes Made

### 1. Frontend: DashboardPage.tsx

**Updated imports:**
```typescript
import { jobMembershipUtils } from '@/lib/supabase-job-membership';
```

**Updated data fetching logic:**
- Now uses `jobMembershipUtils.fetchAccessibleJobs(user.id, user.role)` instead of generic queries
- Properly filters active jobs, calculates progress, and fetches recent logs
- Only shows data for jobs the user has access to

**Key improvements:**
- Respects job membership at the application level
- Provides accurate counts for assigned jobs only
- Shows recent projects and logs filtered by access

### 2. Backend: Database Function

**File:** `update-dashboard-function-job-membership.sql`

**Updated `get_dashboard_data()` function:**
- Checks if user is Main-Contractor
- Filters all queries by job membership using `job_members` table
- Returns data only for accessible jobs

**Query pattern used:**
```sql
WHERE (
  is_main_contractor
  OR EXISTS (
    SELECT 1 FROM job_members jm
    WHERE jm.job_id = j.id
      AND jm.user_id = current_user_id
  )
)
```

## How It Works

### For Main-Contractors:
1. Dashboard shows ALL projects in the system
2. All KPIs include data from all jobs
3. Recent projects list shows all recent jobs
4. Recent logs include logs from all jobs

### For Other Roles (Project Coordinator, Sub-Contractor, Client):
1. Dashboard shows ONLY assigned projects
2. KPIs calculated from assigned jobs only
3. Recent projects list shows only assigned jobs
4. Recent logs include only logs from assigned jobs
5. If not assigned to any jobs, shows appropriate empty state

## Installation Steps

### Step 1: Apply Database Migration

Run the SQL migration to update the database function:

```bash
psql -U your_user -d your_database -f update-dashboard-function-job-membership.sql
```

Or through Supabase dashboard:
1. Go to SQL Editor
2. Copy contents of `update-dashboard-function-job-membership.sql`
3. Execute the query

### Step 2: Frontend Changes Already Applied

The frontend changes have been applied to `src/pages/DashboardPage.tsx`. No additional action needed.

### Step 3: Verify Job Assignments

Ensure users are properly assigned to jobs:

```sql
-- Check job assignments for a user
SELECT 
  j.title as job_title,
  jm.role as job_role,
  jm.assigned_at
FROM job_members jm
JOIN jobs j ON j.id = jm.job_id
WHERE jm.user_id = 'user-uuid-here';
```

If users aren't assigned to jobs, assign them:

```sql
-- Assign a user to a job
INSERT INTO job_members (job_id, user_id, role, assigned_by)
VALUES (
  'job-uuid',
  'user-uuid',
  'Project Coordinator', -- or their role
  'main-contractor-uuid' -- who is assigning them
);
```

## Testing

### Test Case 1: Main-Contractor
1. Log in as Main-Contractor
2. Dashboard should show ALL projects
3. KPIs should reflect all jobs in the system
4. Recent projects should show all recent jobs

**Expected Result:** ✅ All projects visible

### Test Case 2: Project Coordinator (Assigned to 2 jobs)
1. Log in as Project Coordinator
2. Dashboard should show only the 2 assigned projects
3. KPIs should reflect only those 2 jobs
4. Recent projects should show only those 2 jobs

**Expected Result:** ✅ Only assigned projects visible

### Test Case 3: Sub-Contractor (Not assigned to any jobs)
1. Log in as Sub-Contractor
2. Dashboard should show empty state
3. KPIs should show zeros
4. Recent projects should show "No projects have been created yet"

**Expected Result:** ✅ Empty state with message

### Test Case 4: Client (Assigned to 1 job)
1. Log in as Client
2. Dashboard should show only the 1 assigned project
3. KPIs should reflect only that job
4. Recent projects should show only that job

**Expected Result:** ✅ Only assigned project visible

## Assigning Users to Jobs

### Through UI (Main-Contractors only)
1. Navigate to a job detail page
2. Look for "Job Members" or "Team Members" section
3. Click "Assign User" or similar button
4. Select user and their role
5. Save

### Through Database
```sql
-- Assign multiple users to a job
INSERT INTO job_members (job_id, user_id, role, assigned_by)
VALUES 
  ('job-uuid', 'user1-uuid', 'Project Coordinator', 'main-contractor-uuid'),
  ('job-uuid', 'user2-uuid', 'Sub-Contractor', 'main-contractor-uuid'),
  ('job-uuid', 'user3-uuid', 'Client', 'main-contractor-uuid')
ON CONFLICT (job_id, user_id) DO NOTHING;
```

### Bulk Assignment (Assign all existing users to all existing jobs)
```sql
-- WARNING: Only use this for initial setup or testing
-- This assigns ALL users to ALL jobs
INSERT INTO job_members (job_id, user_id, role, assigned_by)
SELECT 
  j.id as job_id,
  u.id as user_id,
  u.role,
  (SELECT id FROM users WHERE role = 'Main-Contractor' LIMIT 1) as assigned_by
FROM jobs j
CROSS JOIN users u
WHERE u.role != 'Main-Contractor' -- Main-Contractors already have access
ON CONFLICT (job_id, user_id) DO NOTHING;
```

## Troubleshooting

### Issue: Dashboard still shows "No projects"

**Possible causes:**
1. User is not assigned to any jobs
2. Database function not updated
3. RLS policies blocking access

**Solutions:**
1. Check job assignments:
   ```sql
   SELECT * FROM job_members WHERE user_id = 'user-uuid';
   ```
2. Verify database function was updated:
   ```sql
   SELECT routine_name, last_altered 
   FROM information_schema.routines 
   WHERE routine_name = 'get_dashboard_data';
   ```
3. Check RLS policies on jobs table

### Issue: Main-Contractor sees empty dashboard

**Possible causes:**
1. No jobs exist in the database
2. Database function error

**Solutions:**
1. Check if jobs exist:
   ```sql
   SELECT count(*) FROM jobs;
   ```
2. Check function execution:
   ```sql
   SELECT get_dashboard_data();
   ```

### Issue: User sees some projects but not all

**Expected behavior:** This is correct! Users should only see projects they're assigned to.

**To verify:**
```sql
-- Check which jobs user is assigned to
SELECT j.title, jm.role, jm.assigned_at
FROM job_members jm
JOIN jobs j ON j.id = jm.job_id
WHERE jm.user_id = 'user-uuid';
```

## Security Notes

1. **Database-Level Enforcement:** Job membership is enforced at the database level through RLS policies
2. **Function Security:** The `get_dashboard_data()` function uses `SECURITY DEFINER` but still respects user context
3. **No Bypass:** Even if frontend code is modified, users cannot access jobs they're not assigned to
4. **Audit Trail:** All assignments tracked with `assigned_by` and `assigned_at` fields

## Related Documentation

- `JOB_MEMBERSHIP_IMPLEMENTATION.md` - Complete job membership system documentation
- `add-job-members-table.sql` - Initial job membership table creation
- `src/lib/supabase-job-membership.ts` - Job membership utility functions
- `src/components/job/JobMembersManager.tsx` - UI component for managing job members

## Summary

The dashboard now correctly shows projects based on job membership:
- ✅ Main-Contractors see all projects
- ✅ Other roles see only assigned projects
- ✅ Empty state shown when no assignments exist
- ✅ All KPIs and recent data filtered by access
- ✅ Database-level enforcement ensures security
- ✅ Both RPC function and fallback queries respect membership

Users will now see accurate project data based on their assignments!
