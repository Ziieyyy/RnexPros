-- Add sample data for testing
-- Run this AFTER fixing RLS policies

-- ============================================================================
-- STEP 1: Create a sample schedule
-- ============================================================================

INSERT INTO schedules (id, name, status)
VALUES 
  ('00000000-0000-0000-0000-000000000001', 'Main Project Schedule', 'active')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- STEP 2: Create sample jobs
-- ============================================================================

INSERT INTO jobs (
  id,
  schedule_id,
  title,
  description,
  client,
  location,
  start_date,
  end_date,
  status,
  progress,
  team_size,
  total_logs,
  reference_no,
  project_type
)
VALUES 
  (
    '00000000-0000-0000-0000-000000000101',
    '00000000-0000-0000-0000-000000000001',
    'Residential Building Project',
    'Construction of a 3-story residential building',
    'ABC Development Corp',
    '123 Main Street, City Center',
    '2024-01-01',
    '2024-12-31',
    'in-progress',
    45,
    12,
    0,
    'PRJ-2024-001',
    'Residential'
  ),
  (
    '00000000-0000-0000-0000-000000000102',
    '00000000-0000-0000-0000-000000000001',
    'Commercial Office Renovation',
    'Complete renovation of office space',
    'XYZ Corporation',
    '456 Business Ave, Downtown',
    '2024-02-01',
    '2024-08-31',
    'in-progress',
    65,
    8,
    0,
    'PRJ-2024-002',
    'Commercial'
  ),
  (
    '00000000-0000-0000-0000-000000000103',
    '00000000-0000-0000-0000-000000000001',
    'Shopping Mall Extension',
    'Extension and modernization of existing mall',
    'Retail Properties Ltd',
    '789 Shopping District',
    '2024-03-01',
    '2025-03-31',
    'pending',
    15,
    20,
    0,
    'PRJ-2024-003',
    'Commercial'
  )
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- STEP 3: Create sample schedule items
-- ============================================================================

INSERT INTO schedule_items (
  job_id,
  title,
  description,
  start_date,
  end_date,
  status
)
VALUES 
  (
    '00000000-0000-0000-0000-000000000101',
    'Foundation Work',
    'Excavation and foundation laying',
    '2024-01-01',
    '2024-02-28',
    'completed'
  ),
  (
    '00000000-0000-0000-0000-000000000101',
    'Structural Framework',
    'Steel and concrete framework construction',
    '2024-03-01',
    '2024-06-30',
    'in-progress'
  ),
  (
    '00000000-0000-0000-0000-000000000102',
    'Demolition Phase',
    'Remove old fixtures and prepare space',
    '2024-02-01',
    '2024-03-15',
    'completed'
  ),
  (
    '00000000-0000-0000-0000-000000000102',
    'Interior Construction',
    'Build new walls and install systems',
    '2024-03-16',
    '2024-07-31',
    'in-progress'
  )
ON CONFLICT DO NOTHING;

-- ============================================================================
-- SUCCESS MESSAGE
-- ============================================================================

DO $$
BEGIN
  RAISE NOTICE '✅ Sample data added successfully!';
  RAISE NOTICE '📊 Created:';
  RAISE NOTICE '   - 1 schedule';
  RAISE NOTICE '   - 3 jobs';
  RAISE NOTICE '   - 4 schedule items';
  RAISE NOTICE '';
  RAISE NOTICE '🚀 Your application is now ready to use!';
  RAISE NOTICE '   Refresh your browser to see the data.';
END $$;

-- Verify data was inserted
SELECT 'Jobs' as table_name, COUNT(*) as count FROM jobs
UNION ALL
SELECT 'Schedules', COUNT(*) FROM schedules
UNION ALL
SELECT 'Schedule Items', COUNT(*) FROM schedule_items;
