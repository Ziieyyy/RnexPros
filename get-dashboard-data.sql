-- Function to get all dashboard data in a single call
create or replace function get_dashboard_data()
returns json
language plpgsql
security definer
as $$
declare
  -- Variable to hold the results
  dashboard_data json;
begin
  -- Ensure the user is authenticated
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  -- Aggregate all data into a single JSON object
  select json_build_object(
    'active_jobs_count', (select count(*) from jobs where status not in ('completed', 'cancelled')),
    'pending_logs_count', (select count(*) from daily_logs where status = 'pending'),
    'total_users_count', (select count(*) from users),
    'average_job_progress', (select avg(progress) from jobs where status = 'in-progress'),
    'active_schedules', (
      select coalesce(json_agg(s), '[]'::json)
      from (
        select
          sch.id,
          sch.name,
          sch.status,
          sch.created_at,
          (select avg(j.progress) from jobs j where j.schedule_id = sch.id) as average_progress
        from schedules sch
        where sch.status = 'active'
        order by sch.created_at desc
        limit 5
      ) s
    ),
    'recent_logs', (
      select coalesce(json_agg(l), '[]'::json)
      from (
        select
          dl.id,
          dl.date,
          dl.status,
          j.title as job_title,
          u.name as user_name
        from daily_logs dl
        join jobs j on dl.job_id = j.id
        join users u on dl.user_id = u.id
        order by dl.date desc
        limit 5
      ) l
    )
  ) into dashboard_data;

  return dashboard_data;
end;
$$;
