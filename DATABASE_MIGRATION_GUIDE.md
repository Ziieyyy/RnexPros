# Database Migration Guide

## What Needs to Be Applied

You need to run **ONE SQL file** that contains all the necessary database changes:

📄 **`apply-all-migrations.sql`**

This file includes:
1. **Job Membership System** - Strict job-based access control
2. **Client Updates Feature** - Client-facing updates in schedule calendar

## How to Apply the Migration

### Option 1: Using Supabase Dashboard (Recommended)

1. Go to your Supabase project dashboard
2. Navigate to **SQL Editor** (left sidebar)
3. Click **New Query**
4. Copy the entire contents of `apply-all-migrations.sql`
5. Paste into the SQL editor
6. Click **Run** (or press Ctrl+Enter)
7. Wait for completion message

### Option 2: Using psql Command Line

```bash
# Connect to your database
psql -U your_username -d your_database_name -f apply-all-migrations.sql

# Or if using Supabase connection string
psql "postgresql://postgres:[YOUR-PASSWORD]@[YOUR-PROJECT-REF].supabase.co:5432/postgres" -f apply-all-migrations.sql
```

### Option 3: Using Supabase CLI

```bash
# If you have Supabase CLI installed
supabase db push

# Or apply directly
supabase db execute --file apply-all-migrations.sql
```

## What Gets Created

### New Tables

1. **`job_members`**
   - Tracks user assignments to jobs
   - Enforces job-based access control
   - Columns: id, job_id, user_id, role, assigned_at, assigned_by

2. **`client_updates`**
   - Stores client-facing project updates
   - Appears in schedule calendar
   - Columns: id, job_id, created_by, update_date, progress_status, executive_summary

3. **`client_update_photos`**
   - Photos attached to client updates
   - Columns: id, update_id, file_url, caption

### New Database Objects

- **View**: `job_calendar_events` - Unified calendar events
- **Function**: `auto_assign_job_creator()` - Auto-assigns job creators
- **Trigger**: `trigger_auto_assign_job_creator` - Runs on job creation
- **Indexes**: Performance indexes on all new tables
- **RLS Policies**: 20+ policies for access control

### Updated RLS Policies

All existing tables get updated policies to respect job membership:
- ✅ jobs
- ✅ daily_logs
- ✅ variation_orders
- ✅ gantt_charts
- ✅ log_comments
- ✅ log_attachments

## Verification Steps

After running the migration, verify it worked:

### 1. Check Tables Exist

```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('job_members', 'client_updates', 'client_update_photos');
```

Expected result: 3 rows

### 2. Check RLS is Enabled

```sql
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('job_members', 'client_updates', 'client_update_photos');
```

Expected: All should show `rowsecurity = true`

### 3. Check Trigger Exists

```sql
SELECT trigger_name, event_object_table 
FROM information_schema.triggers 
WHERE trigger_name = 'trigger_auto_assign_job_creator';
```

Expected: 1 row showing trigger on `jobs` table

### 4. Check View Exists

```sql
SELECT table_name 
FROM information_schema.views 
WHERE table_schema = 'public' 
AND table_name = 'job_calendar_events';
```

Expected: 1 row

### 5. Check Backfill Worked

```sql
-- This should show Main-Contractors assigned to jobs
SELECT COUNT(*) 
FROM job_members jm
JOIN users u ON u.id = jm.user_id
WHERE u.role = 'Main-Contractor';
```

Expected: Number of (Main-Contractors × Jobs)

## What Happens to Existing Data

### ✅ Safe Operations

- **No data is deleted**
- **No data is modified**
- **Only new tables and policies are added**

### 🔄 Automatic Backfill

The migration automatically:
- Assigns all existing Main-Contractors to all existing jobs
- This ensures backward compatibility
- Existing Main-Contractors maintain access to all jobs

### 📊 Impact on Existing Users

**Before Migration**:
- All users could see all jobs (incorrect)

**After Migration**:
- Main-Contractors: See all jobs (correct)
- Other roles: See only assigned jobs (correct)
- Users not assigned to any job: See empty state (correct)

## Rollback (If Needed)

If something goes wrong, you can rollback:

```sql
-- Drop new tables
DROP TABLE IF EXISTS client_update_photos CASCADE;
DROP TABLE IF EXISTS client_updates CASCADE;
DROP TABLE IF EXISTS job_members CASCADE;

-- Drop view
DROP VIEW IF EXISTS job_calendar_events CASCADE;

-- Drop trigger and function
DROP TRIGGER IF EXISTS trigger_auto_assign_job_creator ON jobs;
DROP FUNCTION IF EXISTS auto_assign_job_creator();

-- Restore old RLS policies (you'll need to reapply your original schema)
-- See database-schema.sql for original policies
```

⚠️ **Warning**: Rollback will delete all job assignments and client updates!

## Common Issues

### Issue 1: "relation already exists"

**Cause**: Tables already exist from a previous migration attempt

**Solution**: 
```sql
-- Check what exists
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name LIKE '%job_members%' OR table_name LIKE '%client_update%';

-- If needed, drop and re-run
DROP TABLE IF EXISTS job_members CASCADE;
DROP TABLE IF EXISTS client_updates CASCADE;
DROP TABLE IF EXISTS client_update_photos CASCADE;
```

### Issue 2: "policy already exists"

**Cause**: Policies from previous migration attempt

**Solution**: The migration script includes `DROP POLICY IF EXISTS` statements, so this should auto-resolve. If not:

```sql
-- List all policies
SELECT schemaname, tablename, policyname 
FROM pg_policies 
WHERE schemaname = 'public';

-- Drop specific policy
DROP POLICY IF EXISTS "policy_name" ON table_name;
```

### Issue 3: "permission denied"

**Cause**: Insufficient database permissions

**Solution**: Ensure you're connected as a superuser or database owner:
```sql
-- Check your role
SELECT current_user, current_database();

-- Grant necessary permissions (as superuser)
GRANT ALL ON ALL TABLES IN SCHEMA public TO your_user;
```

### Issue 4: "function auth.uid() does not exist"

**Cause**: Not using Supabase or auth schema not set up

**Solution**: This migration is designed for Supabase. If using plain PostgreSQL, you'll need to:
1. Set up authentication system
2. Replace `auth.uid()` with your auth mechanism
3. Adjust RLS policies accordingly

## Post-Migration Tasks

### 1. Assign Users to Jobs

After migration, you need to assign users to jobs:

```sql
-- Example: Assign a Project Coordinator to a job
INSERT INTO job_members (job_id, user_id, role, assigned_by)
VALUES (
  'job-uuid-here',
  'user-uuid-here',
  'Project Coordinator',
  'main-contractor-uuid-here'
);
```

Or use the UI:
- Navigate to a job detail page
- Use the "Team Members" section
- Click "Assign User"

### 2. Test Access Control

Test with different user roles:

1. **Main-Contractor**: Should see all jobs
2. **Project Coordinator** (unassigned): Should see empty state
3. **Project Coordinator** (assigned to Job A): Should see only Job A
4. **Client** (assigned to Job A): Should see only Job A

### 3. Create First Client Update

Test the client updates feature:

1. Navigate to Schedule page for a job
2. Click "Client Update" button
3. Fill in the form
4. Verify it appears on the calendar

## Support

If you encounter issues:

1. Check the verification steps above
2. Review error messages carefully
3. Check Supabase logs (Dashboard → Logs)
4. Verify your database connection
5. Ensure you have proper permissions

## Summary

✅ **One file to run**: `apply-all-migrations.sql`
✅ **Safe to run**: No data loss
✅ **Automatic backfill**: Main-Contractors auto-assigned
✅ **Backward compatible**: Existing functionality preserved
✅ **New features**: Job membership + Client updates

Run the migration and your database will be ready for the new features!
