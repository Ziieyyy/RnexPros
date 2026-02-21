-- ============================================================
-- Add group_id column to public.users
-- Run in: Supabase > SQL Editor
-- Safe to run multiple times (IF NOT EXISTS guard)
-- ============================================================

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS group_id UUID NULL;

-- Verify
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'users'
ORDER BY ordinal_position;
