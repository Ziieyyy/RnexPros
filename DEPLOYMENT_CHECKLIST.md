# RNEXPRO Deployment Checklist

## 📋 Pre-Deployment

- [ ] Review all changes in this session
- [ ] Backup your current database
- [ ] Test in development environment first
- [ ] Ensure you have database admin access

## 🗄️ Database Migration

### Step 1: Apply SQL Migration

- [ ] Open Supabase Dashboard → SQL Editor
- [ ] Copy contents of `apply-all-migrations.sql`
- [ ] Paste and run the migration
- [ ] Wait for success message
- [ ] Verify no errors in output

### Step 2: Verify Migration

Run these queries to verify:

```sql
-- Check tables exist
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('job_members', 'client_updates', 'client_update_photos');
-- Expected: 3 rows

-- Check RLS enabled
SELECT tablename, rowsecurity FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('job_members', 'client_updates');
-- Expected: All true

-- Check backfill worked
SELECT COUNT(*) FROM job_members;
-- Expected: > 0 if you have Main-Contractors and jobs
```

- [ ] All 3 tables exist
- [ ] RLS is enabled on all tables
- [ ] Backfill created job_members records

## 💻 Frontend Deployment

### New Files to Deploy

**Job Membership System:**
- [ ] `src/lib/supabase-job-membership.ts`
- [ ] `src/components/job/JobMembersManager.tsx`

**Client Updates Feature:**
- [ ] `src/lib/supabase-client-updates.ts`
- [ ] `src/components/client-updates/ClientUpdateModal.tsx`

**Updated Files:**
- [ ] `src/lib/supabase-utils.ts` (updated comments)
- [ ] `src/pages/SchedulePage.tsx` (integrated client updates)

### Build and Deploy

```bash
# Install dependencies (if needed)
npm install

# Build the project
npm run build

# Test locally first
npm run dev

# Deploy to your hosting platform
# (Vercel, Netlify, etc.)
```

- [ ] Build completes without errors
- [ ] No TypeScript errors
- [ ] No linting errors
- [ ] Deployed to hosting platform

## 🧪 Testing

### Test Job Membership

**As Main-Contractor:**
- [ ] Can see all jobs
- [ ] Can create new job
- [ ] Automatically assigned to created job
- [ ] Can assign other users to jobs
- [ ] Can remove users from jobs

**As Project Coordinator (unassigned):**
- [ ] Sees "No projects assigned" message
- [ ] Cannot access job detail pages
- [ ] Cannot see daily logs

**As Project Coordinator (assigned to Job A):**
- [ ] Can see Job A
- [ ] Can see daily logs for Job A
- [ ] Cannot see Job B
- [ ] Cannot see daily logs for Job B

**As Client (assigned to Job A):**
- [ ] Can see Job A
- [ ] Can see client logs for Job A
- [ ] Can review variation orders for Job A
- [ ] Cannot see Job B

**As Sub-Contractor (assigned to Job A):**
- [ ] Can see Job A
- [ ] Can see own SubCon logs for Job A
- [ ] Cannot see Job B

### Test Client Updates

**As Main-Contractor:**
- [ ] Can create client update
- [ ] Update appears on schedule calendar
- [ ] Can view update details
- [ ] Can edit own update
- [ ] Can delete own update

**As Project Coordinator (assigned):**
- [ ] Can create client update
- [ ] Can view all updates for assigned job
- [ ] Can edit own updates
- [ ] Cannot edit others' updates

**As Client (assigned):**
- [ ] Can view client updates
- [ ] Cannot create updates
- [ ] Cannot edit updates
- [ ] Modal shows read-only view

**Schedule Calendar:**
- [ ] Client updates appear as blue badges
- [ ] Clicking badge opens modal
- [ ] Tooltip shows summary preview
- [ ] Legend shows "Client Update" color
- [ ] "Create Client Update" button visible for authorized roles

## 🔒 Security Verification

### RLS Policies

Test that RLS is working:

```sql
-- As a non-Main-Contractor, this should only return assigned jobs
SELECT * FROM jobs;

-- Should only return job_members for accessible jobs
SELECT * FROM job_members;

-- Should only return client_updates for assigned jobs
SELECT * FROM client_updates;
```

- [ ] Jobs filtered by membership
- [ ] Daily logs filtered by membership
- [ ] Variation orders filtered by membership
- [ ] Client updates filtered by membership

### Access Control

- [ ] Cannot bypass RLS via direct API calls
- [ ] Cannot access other users' data
- [ ] Cannot modify data without proper role
- [ ] Cannot delete data created by others

## 📊 Data Migration

### Assign Users to Jobs

After deployment, assign users to jobs:

**Option 1: Using UI**
- [ ] Navigate to job detail page
- [ ] Use "Team Members" section
- [ ] Assign users with appropriate roles

**Option 2: Using SQL**
```sql
INSERT INTO job_members (job_id, user_id, role, assigned_by)
VALUES ('job-id', 'user-id', 'Project Coordinator', 'main-contractor-id');
```

- [ ] All Project Coordinators assigned to their jobs
- [ ] All Clients assigned to their jobs
- [ ] All Sub-Contractors assigned to their jobs

## 📝 Documentation

- [ ] Update user documentation
- [ ] Train users on new features
- [ ] Document job assignment process
- [ ] Document client update creation process

## 🚨 Rollback Plan

If issues occur:

1. **Database Rollback:**
   ```sql
   -- See DATABASE_MIGRATION_GUIDE.md for rollback steps
   ```

2. **Frontend Rollback:**
   - Revert to previous deployment
   - Remove new files
   - Restore old SchedulePage.tsx

- [ ] Rollback plan documented
- [ ] Backup available
- [ ] Team knows rollback procedure

## ✅ Post-Deployment

### Monitor

- [ ] Check error logs
- [ ] Monitor user feedback
- [ ] Watch for performance issues
- [ ] Verify all features working

### Communicate

- [ ] Notify users of new features
- [ ] Send training materials
- [ ] Announce job assignment requirement
- [ ] Provide support contact

## 📞 Support Contacts

- Database Admin: _______________
- Frontend Developer: _______________
- Project Manager: _______________

## 🎉 Completion

- [ ] All tests passed
- [ ] All users can access their jobs
- [ ] Client updates working
- [ ] No critical errors
- [ ] Team trained
- [ ] Documentation updated

---

**Deployment Date:** _______________
**Deployed By:** _______________
**Sign-off:** _______________
