import { supabase } from './supabase';

export interface ScheduleItem {
  id: string;
  job_id: string;
  title: string;
  description?: string;
  start_date: string; // ISO date string
  end_date: string; // ISO date string
  status: 'pending' | 'in-progress' | 'completed';
  assigned_to?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface ScheduleItemInput {
  job_id: string;
  title: string;
  description?: string;
  start_date: string;
  end_date: string;
  status?: 'pending' | 'in-progress' | 'completed';
  assigned_to?: string;
}

export const scheduleItemUtils = {
  /**
   * Fetch schedule items for a specific job
   */
  async fetchScheduleItemsForJob(jobId: string): Promise<ScheduleItem[]> {
    const { data, error } = await supabase
      .from('schedule_items')
      .select('*')
      .eq('job_id', jobId)
      .order('start_date', { ascending: true });

    if (error) {
      console.error('Error fetching schedule items:', error);
      throw new Error(error.message || 'Failed to fetch schedule items');
    }

    return data || [];
  },

  /**
   * Fetch schedule items for a specific month across all jobs or a specific job
   */
  async fetchScheduleItemsForMonth(
    year: number,
    month: number,
    jobId?: string
  ): Promise<ScheduleItem[]> {
    // Calculate date range for the month
    const startDate = new Date(year, month, 1).toISOString().split('T')[0];
    const endDate = new Date(year, month + 1, 0).toISOString().split('T')[0];

    let query = supabase
      .from('schedule_items')
      .select('*')
      .or(`start_date.lte.${endDate},end_date.gte.${startDate}`)
      .order('start_date', { ascending: true });

    if (jobId) {
      query = query.eq('job_id', jobId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching schedule items for month:', error);
      throw new Error(error.message || 'Failed to fetch schedule items');
    }

    return data || [];
  },

  /**
   * Create a new schedule item
   */
  async createScheduleItem(input: ScheduleItemInput): Promise<ScheduleItem> {
    const { data: userData } = await supabase.auth.getUser();
    
    const { data, error } = await supabase
      .from('schedule_items')
      .insert({
        ...input,
        created_by: userData?.user?.id,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating schedule item:', error);
      throw new Error(error.message || 'Failed to create schedule item');
    }

    return data;
  },

  /**
   * Update an existing schedule item
   */
  async updateScheduleItem(
    id: string,
    updates: Partial<ScheduleItemInput>
  ): Promise<ScheduleItem> {
    const { data, error } = await supabase
      .from('schedule_items')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating schedule item:', error);
      throw new Error(error.message || 'Failed to update schedule item');
    }

    return data;
  },

  /**
   * Delete a schedule item
   */
  async deleteScheduleItem(id: string): Promise<void> {
    const { error } = await supabase
      .from('schedule_items')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting schedule item:', error);
      throw new Error(error.message || 'Failed to delete schedule item');
    }
  },

  /**
   * Get status color for UI display
   */
  getStatusColor(status: ScheduleItem['status']): string {
    switch (status) {
      case 'pending':
        return 'bg-yellow-500 border-yellow-600';
      case 'in-progress':
        return 'bg-blue-600 border-blue-700';
      case 'completed':
        return 'bg-green-600 border-green-700';
      default:
        return 'bg-gray-500 border-gray-600';
    }
  },

  /**
   * Get status label for UI display
   */
  getStatusLabel(status: ScheduleItem['status']): string {
    switch (status) {
      case 'pending':
        return 'Pending';
      case 'in-progress':
        return 'In Progress';
      case 'completed':
        return 'Completed';
      default:
        return 'Unknown';
    }
  },
};
