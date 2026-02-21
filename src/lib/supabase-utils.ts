import { supabase } from './supabase';
import { Job, DailyLog, Schedule } from './supabase';

// Utility functions for interacting with Supabase
export const supabaseUtils = {
  // Fetch dashboard stats
  fetchDashboardStats: async () => {
    try {
      // Count active jobs
      const { count: activeJobsCount } = await supabase
        .from('jobs')
        .select('*', { count: 'exact', head: true })
        .neq('status', 'completed');
      
      // Count total daily logs
      const { count: dailyLogsCount } = await supabase
        .from('daily_logs')
        .select('*', { count: 'exact', head: true });
        
      // Count team members (users)
      const { count: teamMembersCount } = await supabase
        .from('users')
        .select('*', { count: 'exact', head: true });
      
      // Calculate completion rate
      const { data: completedJobs } = await supabase
        .from('jobs')
        .select('progress')
        .eq('status', 'completed');
        
      const avgProgress = completedJobs?.length 
        ? Math.round(completedJobs.reduce((sum, job) => sum + job.progress, 0) / completedJobs.length)
        : 0;

      return {
        activeJobs: activeJobsCount || 0,
        dailyLogs: dailyLogsCount || 0,
        teamMembers: teamMembersCount || 0,
        completionRate: `${avgProgress}%`,
      };
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      throw error;
    }
  },

  // Fetch schedules
  fetchSchedules: async () => {
    try {
      const { data, error } = await supabase
        .from('schedules')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as Schedule[];
    } catch (error) {
      console.error('Error fetching schedules:', error);
      throw error;
    }
  },

  // Fetch jobs
  // DEPRECATED: Use jobMembershipUtils.fetchAccessibleJobs instead
  // This function now respects job membership via RLS
  fetchJobs: async () => {
    try {
      const { data, error } = await supabase
        .from('jobs')
        .select(`
          *,
          schedule:schedules(name)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      // RLS will automatically filter based on job membership
      return data as Job[];
    } catch (error) {
      console.error('Error fetching jobs:', error);
      throw error;
    }
  },

  // Fetch jobs by schedule
  fetchJobsBySchedule: async (scheduleId: string) => {
    try {
      const { data, error } = await supabase
        .from('jobs')
        .select('*')
        .eq('schedule_id', scheduleId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as Job[];
    } catch (error) {
      console.error('Error fetching jobs by schedule:', error);
      throw error;
    }
  },

  // Fetch daily logs by job
  fetchDailyLogsByJob: async (jobId: string) => {
    try {
      const { data, error } = await supabase
        .from('daily_logs')
        .select(`
          *,
          user:users!daily_logs_user_id_fkey(name, role)
        `)
        .eq('job_id', jobId)
        .order('date', { ascending: false });

      if (error) throw error;
      return data as DailyLog[];
    } catch (error) {
      console.error('Error fetching daily logs by job:', error);
      throw error;
    }
  },

  // Fetch daily log by ID
  fetchDailyLogById: async (logId: string) => {
    try {
      const { data, error } = await supabase
        .from('daily_logs')
        .select(`
          *,
          user:users!daily_logs_user_id_fkey(name, role),
          job:jobs(title, client)
        `)
        .eq('id', logId)
        .single();

      if (error) throw error;
      return data as DailyLog;
    } catch (error) {
      console.error('Error fetching daily log by ID:', error);
      throw error;
    }
  },

  // Create daily log
  createDailyLog: async (logData: Partial<DailyLog>) => {
    try {
      const { data, error } = await supabase
        .from('daily_logs')
        .insert([logData])
        .select()
        .single();

      if (error) throw error;
      return data as DailyLog;
    } catch (error) {
      console.error('Error creating daily log:', error);
      throw error;
    }
  },
  
  // Create job
  // DEPRECATED: Use jobMembershipUtils.createJobWithMembership instead
  // This ensures the creator is auto-assigned via trigger
  createJob: async (jobData: any) => {
    try {
      const { data, error } = await supabase
        .from('jobs')
        .insert([jobData])
        .select()
        .single();

      if (error) throw error;
      // Note: The database trigger auto_assign_job_creator will automatically
      // assign the creator to the job_members table
      return data;
    } catch (error) {
      console.error('Error creating job:', error);
      throw error;
    }
  },

  // Update daily log
  updateDailyLog: async (logId: string, logData: Partial<DailyLog>) => {
    try {
      const { data, error } = await supabase
        .from('daily_logs')
        .update(logData)
        .eq('id', logId)
        .select()
        .single();

      if (error) throw error;
      return data as DailyLog;
    } catch (error) {
      console.error('Error updating daily log:', error);
      throw error;
    }
  },
  
  // Fetch recent logs
  fetchRecentLogs: async (limit: number = 5) => {
    try {
      const { data, error } = await supabase
        .from('daily_logs')
        .select(`
          *,
          user:users!daily_logs_user_id_fkey(name, role),
          job:jobs(title)
        `)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data as DailyLog[];
    } catch (error) {
      console.error('Error fetching recent logs:', error);
      throw error;
    }
  },

  // Fetch variation orders
  fetchVariationOrders: async (jobId?: string) => {
    try {
      let query = supabase
        .from('variation_orders')
        .select(`
          *,
          job:jobs(title, client),
          requested_by_user:users(name, role),
          reviewed_by_user:users(name, role)
        `)
        .order('created_at', { ascending: false });

      if (jobId) {
        query = query.eq('job_id', jobId);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error fetching variation orders:', error);
      throw error;
    }
  },

  // Fetch variation order by ID
  fetchVariationOrderById: async (orderId: string) => {
    try {
      const { data, error } = await supabase
        .from('variation_orders')
        .select(`
          *,
          job:jobs(title, client),
          requested_by_user:users(name, role),
          reviewed_by_user:users(name, role)
        `)
        .eq('id', orderId)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error fetching variation order by ID:', error);
      throw error;
    }
  },

  // Create variation order
  createVariationOrder: async (orderData: any) => {
    try {
      const { data, error } = await supabase
        .from('variation_orders')
        .insert([orderData])
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error creating variation order:', error);
      throw error;
    }
  },

  // Update variation order
  updateVariationOrder: async (orderId: string, orderData: any) => {
    try {
      const { data, error } = await supabase
        .from('variation_orders')
        .update(orderData)
        .eq('id', orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error updating variation order:', error);
      throw error;
    }
  },

  // Fetch gantt charts
  fetchGanttCharts: async (jobId?: string) => {
    try {
      let query = supabase
        .from('gantt_charts')
        .select(`
          *,
          job:jobs(title, client),
          created_by_user:users(name)
        `)
        .order('created_at', { ascending: false });

      if (jobId) {
        query = query.eq('job_id', jobId);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error fetching gantt charts:', error);
      throw error;
    }
  },

  // Fetch gantt chart by ID
  fetchGanttChartById: async (chartId: string) => {
    try {
      const { data, error } = await supabase
        .from('gantt_charts')
        .select(`
          *,
          job:jobs(title, client),
          created_by_user:users(name)
        `)
        .eq('id', chartId)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error fetching gantt chart by ID:', error);
      throw error;
    }
  },

  // Create gantt chart
  createGanttChart: async (chartData: any) => {
    try {
      const { data, error } = await supabase
        .from('gantt_charts')
        .insert([chartData])
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error creating gantt chart:', error);
      throw error;
    }
  },

  // Update gantt chart
  updateGanttChart: async (chartId: string, chartData: any) => {
    try {
      const { data, error } = await supabase
        .from('gantt_charts')
        .update(chartData)
        .eq('id', chartId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error updating gantt chart:', error);
      throw error;
    }
  },

  // Fetch log comments
  fetchLogComments: async (logId: string) => {
    try {
      const { data, error } = await supabase
        .from('log_comments')
        .select(`
          *,
          user:users!log_comments_user_id_fkey(name, role)
        `)
        .eq('log_id', logId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error fetching log comments:', error);
      throw error;
    }
  },

  // Create log comment
  createLogComment: async (commentData: any) => {
    try {
      const { data, error } = await supabase
        .from('log_comments')
        .insert([commentData])
        .select(`
          *,
          user:users!log_comments_user_id_fkey(name, role)
        `)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error creating log comment:', error);
      throw error;
    }
  },

  // Update log comment
  updateLogComment: async (commentId: string, commentData: any) => {
    try {
      const { data, error } = await supabase
        .from('log_comments')
        .update(commentData)
        .eq('id', commentId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error updating log comment:', error);
      throw error;
    }
  },

  // Delete log comment
  deleteLogComment: async (commentId: string) => {
    try {
      const { error } = await supabase
        .from('log_comments')
        .delete()
        .eq('id', commentId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error deleting log comment:', error);
      throw error;
    }
  }
};