# Job Membership Implementation Guide

## Overview

This document explains the strict job-based access control implementation for the RNEXPRO construction management system. The system now enforces that users must be explicitly assigned to jobs before they can access any job-related data.

## Core Business Rule

**A job is visible only to users who are explicitly assigned to that job, except for Main-Contractors who have global visibility.**

## Database Changes

### 1. New Table: `job_members`

```sql
CREATE TABLE job_members (
  id UUID PRIMARY KEY,
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(50) NOT NULL,
  assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  assigned_by UUID REFERENCES users(id),
  UNIQUE(job_id, user_id)
);
```

**Purpose**: Tracks which users are assigned to which jobs and their role in that job context.

**Key Points**:
- One user can only be assigned once per job (UNIQUE constraint)
- Cascading deletes ensure cleanup when jobs or users are deleted
- `role` field stores the user's role in the context of this specific job
- `assigned_by` tracks who assigned the user (for audit purposes)

### 2. Auto-Assignment Trigger

```sql
CREATE FUNCTION auto_assign_job_creator()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO job_members (job_id, user_id, role, assigned_by)
  VALUES (NEW.id, auth.uid(), 'Main-Contractor', auth.uid());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_auto_assign_job_creator
AFTER INSERT ON jobs
FOR EACH ROW
EXECUTE FUNCTION auto_assign_job_creator();
```

**Purpose**: Automatically assigns the Main-Contractor who creates a job to that job's membership.

**Why**: Ensures the creator always has access to the job they created.

### 3. Updated RLS Policies

#### Jobs Table

**OLD** (Incorrect):
```sql
-- All roles can view jobs
CREATE POLICY "All roles can view jobs" ON jobs
FOR SELECT TO authenticated
USING (true);
```

**NEW** (Correct):
```sql
-- Users can view assigned jobs
CREATE POLICY "Users can view assigned jobs" ON jobs
FOR SELECT TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  OR
  EXISTS (
    SELECT 1 FROM job_members 
    WHERE job_members.job_id = jobs.id 
    AND job_members.user_id = auth.uid()
  )
);
```

**Impact**: 
- Main-Contractors see all jobs
- Other roles see only jobs they're assigned to
- Database enforces this at the RLS level (cannot be bypassed)

#### Daily Logs Table

**Updated Policy**:
```sql
CREATE POLICY "Users can view logs for assigned jobs" ON daily_logs
FOR SELECT TO authenticated
USING (
  -- Must have access to the job first
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
    OR
    EXISTS (
      SELECT 1 FROM job_members 
      WHERE job_members.job_id = daily_logs.job_id 
      AND job_members.user_id = auth.uid()
    )
  )
  AND
  -- Then apply log_type visibility rules
  (log_type = 'general' OR ...)
);
```

**Impact**: Users must be assigned to a job before they can see any logs for that job, even if log_type rules would normally allow it.

#### Variation Orders, Gantt Charts, Comments, Attachments

All job-scoped entities now have similar policies that check job membership first.

## Frontend Implementation

### 1. Job Membership Utilities

**File**: `src/lib/supabase-job-membership.ts`

**Key Functions**:

```typescript
// Fetch jobs based on role and membership
fetchAccessibleJobs(userId: string, userRole: string)

// Check if user has access to a specific job
checkJobAccess(userId: string, jobId: string, userRole: string): Promise<boolean>

// Fetch members assigned to a job
fetchJobMembers(jobId: string): Promise<JobMember[]>

// Assign a user to a job (Main-Contractor only)
assignUserToJob(jobId: string, userId: string, role: string, assignedBy: string)

// Remove a user from a job (Main-Contractor only)
removeUserFromJob(jobId: string, userId: string)

// Create job with automatic creator assignment
createJobWithMembership(jobData: any, creatorId: string)
```

### 2. Job Members Manager Component

**File**: `src/components/job/JobMembersManager.tsx`

**Features**:
- Display list of assigned team members
- Assign new users to the job (Main-Contractor only)
- Remove users from the job (Main-Contractor only)
- Shows read-only view for non-Main-Contractors

**Usage**:
```tsx
import JobMembersManager from '@/components/job/JobMembersManager';

<JobMembersManager jobId={job.id} />
```

### 3. Updated Job Fetching

**Before**:
```typescript
// This would return ALL jobs regardless of membership
const jobs = await supabaseUtils.fetchJobs();
```

**After**:
```typescript
// Option 1: Use RLS (automatic filtering)
const jobs = await supabaseUtils.fetchJobs(); // RLS filters automatically

// Option 2: Explicit membership check (recommended)
const jobs = await jobMembershipUtils.fetchAccessibleJobs(user.id, user.role);
```

**Recommendation**: Use `jobMembershipUtils.fetchAccessibleJobs()` for clarity and explicit intent.

## Migration Strategy

### Step 1: Apply SQL Migration

```bash
# Run the migration script
psql -U your_user -d your_database -f add-job-members-table.sql
```

This will:
1. Create `job_members` table
2. Update all RLS policies
3. Create auto-assignment trigger
4. Backfill existing Main-Contractors to all existing jobs

### Step 2: Update Frontend Code

1. Replace `supabaseUtils.fetchJobs()` calls with `jobMembershipUtils.fetchAccessibleJobs()`
2. Add `JobMembersManager` component to job detail pages
3. Update job creation to use `jobMembershipUtils.createJobWithMembership()`

### Step 3: Test Access Control

**Test Cases**:

1. **Main-Contractor**:
   - ✅ Can see all jobs
   - ✅ Can create jobs
   - ✅ Can assign users to jobs
   - ✅ Can remove users from jobs

2. **Project Coordinator** (not assigned):
   - ✅ Sees empty state on jobs page
   - ❌ Cannot access job detail pages
   - ❌ Cannot see daily logs for unassigned jobs

3. **Project Coordinator** (assigned to Job A):
   - ✅ Can see Job A
   - ✅ Can see daily logs for Job A
   - ❌ Cannot see Job B
   - ❌ Cannot see daily logs for Job B

4. **Sub-Contractor** (assigned to Job A):
   - ✅ Can see Job A
   - ✅ Can see own SubCon logs for Job A
   - ❌ Cannot see Job B
   - ❌ Cannot assign users

5. **Client** (assigned to Job A):
   - ✅ Can see Job A
   - ✅ Can see Client logs for Job A
   - ✅ Can review variation orders for Job A
   - ❌ Cannot see Job B
   - ❌ Cannot see variation orders for Job B

## Example Queries

### Fetch Jobs for Current User

```typescript
import { jobMembershipUtils } from '@/lib/supabase-job-membership';
import { useAuth } from '@/contexts/AuthContext';

const { user } = useAuth();

// Fetch accessible jobs
const jobs = await jobMembershipUtils.fetchAccessibleJobs(
  user.id,
  user.role
);

if (jobs.length === 0) {
  // Show empty state: "No projects assigned to you yet"
}
```

### Check Job Access Before Navigation

```typescript
const hasAccess = await jobMembershipUtils.checkJobAccess(
  user.id,
  jobId,
  user.role
);

if (!hasAccess) {
  // Redirect to jobs page or show access denied
  navigate('/jobs');
  toast({
    title: 'Access Denied',
    description: 'You are not assigned to this project',
    variant: 'destructive'
  });
}
```

### Assign User to Job

```typescript
// Only Main-Contractors can do this
if (user.role === 'Main-Contractor') {
  await jobMembershipUtils.assignUserToJob(
    jobId,
    selectedUserId,
    'Project Coordinator', // Role in this job
    user.id // Who is assigning
  );
}
```

### Create Job with Auto-Assignment

```typescript
const newJob = await jobMembershipUtils.createJobWithMembership(
  {
    title: 'New Construction Project',
    client: 'ABC Corp',
    location: 'Downtown',
    start_date: '2024-01-01',
    end_date: '2024-12-31',
    status: 'pending'
  },
  user.id // Creator will be auto-assigned
);
```

## Security Guarantees

1. **Database-Level Enforcement**: RLS policies enforce access control at the database level. Even if frontend code is bypassed, users cannot access unauthorized data.

2. **No Global Visibility**: Only Main-Contractors have global visibility. All other roles are strictly limited to assigned jobs.

3. **Cascading Protection**: Job-scoped entities (daily logs, variation orders, gantt charts, comments, attachments) inherit job membership restrictions.

4. **Audit Trail**: `assigned_by` field tracks who assigned users, providing accountability.

5. **Automatic Cleanup**: Cascading deletes ensure no orphaned records when jobs or users are deleted.

## Common Pitfalls to Avoid

❌ **DON'T**: Filter jobs in frontend only
```typescript
// BAD: This bypasses RLS and may expose unauthorized data
const allJobs = await supabaseUtils.fetchJobs();
const filteredJobs = allJobs.filter(job => userHasAccess(job));
```

✅ **DO**: Let RLS filter at database level
```typescript
// GOOD: RLS automatically filters based on membership
const jobs = await jobMembershipUtils.fetchAccessibleJobs(user.id, user.role);
```

❌ **DON'T**: Use role-only checks for job access
```typescript
// BAD: Role alone doesn't determine job access
if (user.role === 'Project Coordinator') {
  // Show all jobs - WRONG!
}
```

✅ **DO**: Check job membership explicitly
```typescript
// GOOD: Check actual membership
const hasAccess = await jobMembershipUtils.checkJobAccess(user.id, jobId, user.role);
```

❌ **DON'T**: Forget to assign creator when creating jobs
```typescript
// BAD: Creator might not have access to their own job
await supabase.from('jobs').insert([jobData]);
```

✅ **DO**: Use the membership-aware creation function
```typescript
// GOOD: Creator is automatically assigned via trigger
await jobMembershipUtils.createJobWithMembership(jobData, user.id);
```

## Backward Compatibility

The migration script includes a backfill step that assigns all existing Main-Contractors to all existing jobs:

```sql
INSERT INTO job_members (job_id, user_id, role, assigned_by)
SELECT j.id, u.id, u.role, u.id
FROM jobs j
CROSS JOIN users u
WHERE u.role = 'Main-Contractor'
ON CONFLICT (job_id, user_id) DO NOTHING;
```

This ensures existing Main-Contractors maintain access to all jobs after the migration.

## Monitoring and Debugging

### Check User's Job Assignments

```sql
SELECT 
  jm.job_id,
  j.title,
  jm.role,
  jm.assigned_at
FROM job_members jm
JOIN jobs j ON j.id = jm.job_id
WHERE jm.user_id = 'user-uuid-here';
```

### Check Job's Assigned Members

```sql
SELECT 
  u.name,
  u.role as global_role,
  jm.role as job_role,
  jm.assigned_at
FROM job_members jm
JOIN users u ON u.id = jm.user_id
WHERE jm.job_id = 'job-uuid-here';
```

### Verify RLS is Working

```sql
-- As a non-Main-Contractor user, this should only return assigned jobs
SELECT * FROM jobs;

-- As a Main-Contractor, this should return all jobs
SELECT * FROM jobs;
```

## Summary

This implementation enforces strict job-based access control that:
- ✅ Requires explicit job assignment for all non-Main-Contractor users
- ✅ Enforces access control at the database level (RLS)
- ✅ Provides Main-Contractors with tools to manage job membership
- ✅ Maintains backward compatibility with existing data
- ✅ Cascades access control to all job-scoped entities
- ✅ Provides clear empty states when users have no assignments
- ✅ Includes audit trail for accountability

The system is now truly job-centric with database-enforced isolation between jobs.
