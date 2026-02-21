# Quick Fix for "column users.group_id does not exist" Error

## Problem
Your application code is trying to query `group_id` from the `users` table, but the column doesn't exist in your database yet.

## Solution: Run the migration to add group_id

### Step 1: Run the multi-tenancy migration
Go to your Supabase SQL Editor and run the file: `add-user-group-multi-tenancy.sql`

This will:
- Create the `user_group` table
- Add `group_id` column to `users`, `jobs`, and other tables
- Set up proper RLS policies
- Create a default group for existing users

### Step 2: After the migration, verify it worked
Run this query in Supabase SQL Editor:
```sql
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'users';
```

You should see `group_id` in the list.

### Step 3: Refresh your application
Clear your browser cache and reload the page.

## Alternative: Remove group_id from the code (Not recommended)

If you don't want multi-tenancy yet, you need to remove `group_id` from all queries in your code. This is not recommended as it seems your application is designed for multi-tenancy.
