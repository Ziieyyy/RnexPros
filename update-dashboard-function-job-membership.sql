-- Update get_dashboard_data function to respect job membership
-- This ensures users only see data for jobs they're assigned to

CREATE OR REPLACE FUNCTION get_dashboard_data()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  dashboard_data json;
  current_user_id uuid;
  current_user_role text;
  is_main_contractor boolean;
BEGIN
  -- Ensure the user is authenticated
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Get current user info
  current_user_id := auth.uid();
  
  SELECT role INTO current_user_role
  FROM users
  WHERE id = current_user_id;

  -- Check if user is Main-Contractor (has access to all jobs)
  is_main_contractor := (current_user_role = 'Main-Contractor');

  -- Aggregate all data into a single JSON object
  -- All queries now respect job membership
  SELECT json_build_object(
    'active_jobs_count', (
      SELECT count(*)
      FROM jobs j
      WHERE j.status NOT IN ('completed', 'cancelled')
        AND (
          is_main_contractor
          OR EXISTS (
            SELECT 1 FROM job_members jm
            WHERE jm.job_id = j.id
              AND jm.user_id = current_user_id
          )
        )
    ),
    'pending_logs_count', (
      SELECT count(*)
      FROM daily_logs dl
      WHERE dl.status = 'pending'
        AND (
          is_main_contractor
          OR EXISTS (
            SELECT 1 FROM job_members jm
            WHERE jm.job_id = dl.job_id
              AND jm.user_id = current_user_id
          )
        )
    ),
    'total_users_count', (
      SELECT count(*) FROM users
    ),
    'average_job_progress', (
      SELECT COALESCE(avg(j.progress), 0)
      FROM jobs j
      WHERE j.status = 'in-progress'
        AND (
          is_main_contractor
          OR EXISTS (
            SELECT 1 FROM job_members jm
            WHERE jm.job_id = j.id
              AND jm.user_id = current_user_id
          )
        )
    ),
    'recent_projects', (
      SELECT COALESCE(json_agg(p), '[]'::json)
      FROM (
        SELECT
          j.id,
          j.title,
          j.client,
          j.status,
          j.progress
        FROM jobs j
        WHERE (
          is_main_contractor
          OR EXISTS (
            SELECT 1 FROM job_members jm
            WHERE jm.job_id = j.id
              AND jm.user_id = current_user_id
          )
        )
        ORDER BY j.created_at DESC
        LIMIT 5
      ) p
    ),
    'recent_logs', (
      SELECT COALESCE(json_agg(l), '[]'::json)
      FROM (
        SELECT
          dl.id,
          dl.date,
          dl.status,
          j.title as job_title,
          u.name as user_name
        FROM daily_logs dl
        JOIN jobs j ON dl.job_id = j.id
        JOIN users u ON dl.user_id = u.id
        WHERE (
          is_main_contractor
          OR EXISTS (
            SELECT 1 FROM job_members jm
            WHERE jm.job_id = dl.job_id
              AND jm.user_id = current_user_id
          )
        )
        ORDER BY dl.date DESC
        LIMIT 5
      ) l
    )
  ) INTO dashboard_data;

  RETURN dashboard_data;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION get_dashboard_data() TO authenticated;

-- Add comment explaining the function
COMMENT ON FUNCTION get_dashboard_data() IS 
'Returns dashboard data filtered by job membership. Main-Contractors see all jobs, other roles see only assigned jobs.';
