-- Migration script to add missing columns to existing tables
-- This should be run BEFORE the main database-schema.sql

-- Add log_type column to daily_logs table if it doesn't exist
ALTER TABLE daily_logs 
ADD COLUMN IF NOT EXISTS log_type VARCHAR(50) DEFAULT 'general';

-- Update any existing rows to have a default log_type
UPDATE daily_logs 
SET log_type = 'general' 
WHERE log_type IS NULL;

-- Ensure the column is properly typed for the RLS policies
ALTER TABLE daily_logs 
ALTER COLUMN log_type SET DEFAULT 'general';

-- Add any other missing columns that might be needed
-- (Add more ALTER TABLE statements here as needed for other tables)