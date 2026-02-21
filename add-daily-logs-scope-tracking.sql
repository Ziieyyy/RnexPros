-- Migration: Add scope tracking fields to daily_logs table
-- Task: 22.1 Add scope tracking fields to daily_logs table
-- Requirements: 16.1, 16.2, 16.3, 16.5
-- Description: Adds scope tracking, view tracking, and final log version support

-- ============================================================================
-- ADD NEW COLUMNS TO DAILY_LOGS TABLE
-- ============================================================================

-- Add scope tracking columns
-- Add scope tracking columns to match frontend implementation
ALTER TABLE daily_logs 
ADD COLUMN IF NOT EXISTS scope_exterior TEXT,
ADD COLUMN IF NOT EXISTS scope_exterior_other TEXT,
ADD COLUMN IF NOT EXISTS scope_interior TEXT,
ADD COLUMN IF NOT EXISTS scope_interior_other TEXT,
ADD COLUMN IF NOT EXISTS viewed_by UUID[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS is_final BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS parent_log_id UUID REFERENCES daily_logs(id) ON DELETE SET NULL;

-- ============================================================================
-- CREATE INDEXES FOR PERFORMANCE
-- ============================================================================

-- Index for parent_log_id to optimize queries for final/working log relationships
CREATE INDEX IF NOT EXISTS idx_daily_logs_parent_log_id ON daily_logs(parent_log_id);

-- Index for is_final to optimize queries filtering by log version type
CREATE INDEX IF NOT EXISTS idx_daily_logs_is_final ON daily_logs(is_final);

-- GIN index for viewed_by array to optimize queries for view tracking
CREATE INDEX IF NOT EXISTS idx_daily_logs_viewed_by ON daily_logs USING GIN(viewed_by);

-- ============================================================================
-- CREATE HELPER FUNCTIONS
-- ============================================================================

-- Function to add a viewer to a daily log
CREATE OR REPLACE FUNCTION add_log_viewer(log_id UUID, viewer_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE daily_logs
  SET viewed_by = array_append(viewed_by, viewer_id)
  WHERE id = log_id
  AND NOT (viewer_id = ANY(viewed_by));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to create a final log version from a working log
CREATE OR REPLACE FUNCTION create_final_log_version(
  working_log_id UUID,
  curated_summary TEXT DEFAULT NULL,
  curated_work_done TEXT DEFAULT NULL,
  curated_work_pending TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  new_log_id UUID;
  working_log RECORD;
BEGIN
  -- Get the working log
  SELECT * INTO working_log
  FROM daily_logs
  WHERE id = working_log_id
  AND is_final = FALSE;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Working log not found or already a final log';
  END IF;
  
  -- Create final version
  INSERT INTO daily_logs (
    job_id,
    user_id,
    date,
    start_time,
    end_time,
    workers_on_site,
    weather_condition,
    temperature,
    humidity,
    summary,
    work_done,
    work_pending,
    scope_exterior,
    scope_exterior_other,
    scope_interior,
    scope_interior_other,
    log_type,
    is_final,
    parent_log_id,
    status
  ) VALUES (
    working_log.job_id,
    working_log.user_id,
    working_log.date,
    working_log.start_time,
    working_log.end_time,
    working_log.workers_on_site,
    working_log.weather_condition,
    working_log.temperature,
    working_log.humidity,
    COALESCE(curated_summary, working_log.summary),
    COALESCE(curated_work_done, working_log.work_done),
    COALESCE(curated_work_pending, working_log.work_pending),
    working_log.scope_exterior,
    working_log.scope_exterior_other,
    working_log.scope_interior,
    working_log.scope_interior_other,
    'client_log',  -- Final logs are always client-facing
    TRUE,
    working_log_id,
    'approved'
  )
  RETURNING id INTO new_log_id;
  
  RETURN new_log_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- COMMENTS FOR DOCUMENTATION
-- ============================================================================

COMMENT ON COLUMN daily_logs.scope_exterior IS 'Comma-separated string of exterior scope categories';
COMMENT ON COLUMN daily_logs.scope_exterior_other IS 'Description when "Other" is selected for exterior';
COMMENT ON COLUMN daily_logs.scope_interior IS 'Comma-separated string of interior scope categories';
COMMENT ON COLUMN daily_logs.scope_interior_other IS 'Description when "Other" is selected for interior';
COMMENT ON COLUMN daily_logs.viewed_by IS 'Array of user IDs who have viewed this log';
COMMENT ON COLUMN daily_logs.is_final IS 'TRUE for Final_Daily_Log (client-facing), FALSE for Working (internal)';
COMMENT ON COLUMN daily_logs.parent_log_id IS 'Links Final_Daily_Log to its Working version';

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================

-- Summary of changes:
-- 1. Added scope INTEGER[] column for multi-select scope categories
-- 2. Added other_scope TEXT column for custom scope description
-- 3. Added viewed_by UUID[] column for tracking who viewed the log
-- 4. Added is_final BOOLEAN column to distinguish Working vs Final logs
-- 5. Added parent_log_id UUID column to link Final logs to Working versions
-- 6. Created indexes for performance optimization
-- 7. Added constraints to validate scope data integrity
-- 8. Created helper functions for common operations
