-- ============================================================
-- RNEXPRO: Auth Schema Migration
-- Adds email and password_hash columns to users table.
-- Run this in Supabase SQL Editor.
-- Safe to run multiple times (IF NOT EXISTS guards).
-- ============================================================

-- 1. Add email column (unique, mirrors Supabase auth.users email)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email TEXT UNIQUE;

-- 2. Add password_hash column (Supabase Auth handles hashing;
--    this column is a reference placeholder if you store hashes separately.
--    Supabase Auth already secures passwords — do NOT store raw passwords.)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_hash TEXT;

-- 3. Backfill email from Supabase's auth.users (links by UUID)
--    This syncs any existing auth users' emails into the users table.
UPDATE users u
SET email = a.email
FROM auth.users a
WHERE u.id = a.id
  AND u.email IS NULL;

-- 4. Apply NOT NULL constraint AFTER backfill (safe)
--    Only run this line if every user row now has an email.
--    Comment out if you're not ready for this constraint yet.
-- ALTER TABLE users ALTER COLUMN email SET NOT NULL;

-- 5. Create index for fast email lookups on login
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users (email);

-- 6. Update RLS: ensure users can only read their own row
--    (already enforced by existing policies, but shown here for clarity)
-- No changes needed if RLS is already set to: auth.uid() = id

-- ============================================================
-- VERIFICATION: Check the columns were added (public schema only)
-- ============================================================
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'          -- ← filters out auth.users duplicates
  AND table_name = 'users'
  AND column_name IN ('email', 'password_hash', 'role', 'name', 'id')
ORDER BY column_name;
