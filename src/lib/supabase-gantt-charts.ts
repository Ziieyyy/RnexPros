import { supabase } from './supabase';

export interface GanttChartTask {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  progress: number;
  dependencies: string[];
}

export interface GanttChart {
  id: string;
  job_id: string;
  name: string;
  data: {
    tasks: GanttChartTask[];
  };
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface GanttChartWithJob extends GanttChart {
  job: {
    id: string;
    title: string;
    status: string;
  };
}

export interface GanttChartInput {
  job_id: string;
  name: string;
  data: {
    tasks: GanttChartTask[];
  };
}

export const ganttChartUtils = {
  /**
   * Fetch all Gantt charts with their associated job information
   */
  async fetchAllGanttCharts(): Promise<GanttChartWithJob[]> {
    const { data, error } = await supabase
      .from('gantt_charts')
      .select(`
        *,
        job:jobs(id, title, status)
      `)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching gantt charts:', error);
      throw new Error(error.message || 'Failed to fetch gantt charts');
    }

    return data || [];
  },

  /**
   * Fetch a specific Gantt chart by ID
   */
  async fetchGanttChartById(id: string): Promise<GanttChart | null> {
    const { data, error } = await supabase
      .from('gantt_charts')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      console.error('Error fetching gantt chart:', error);
      throw new Error(error.message || 'Failed to fetch gantt chart');
    }

    return data;
  },

  /**
   * Fetch Gantt charts for a specific job
   */
  async fetchGanttChartsForJob(jobId: string): Promise<GanttChart[]> {
    const { data, error } = await supabase
      .from('gantt_charts')
      .select('*')
      .eq('job_id', jobId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching gantt charts for job:', error);
      throw new Error(error.message || 'Failed to fetch gantt charts');
    }

    return data || [];
  },

  /**
   * Create a new Gantt chart
   */
  async createGanttChart(input: GanttChartInput): Promise<GanttChart> {
    const { data: userData } = await supabase.auth.getUser();
    
    const { data, error } = await supabase
      .from('gantt_charts')
      .insert({
        ...input,
        created_by: userData?.user?.id,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating gantt chart:', error);
      throw new Error(error.message || 'Failed to create gantt chart');
    }

    return data;
  },

  /**
   * Update an existing Gantt chart
   */
  async updateGanttChart(
    id: string,
    updates: Partial<GanttChartInput>
  ): Promise<GanttChart> {
    const { data, error } = await supabase
      .from('gantt_charts')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating gantt chart:', error);
      throw new Error(error.message || 'Failed to update gantt chart');
    }

    return data;
  },

  /**
   * Delete a Gantt chart
   */
  async deleteGanttChart(id: string): Promise<void> {
    const { error } = await supabase
      .from('gantt_charts')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting gantt chart:', error);
      throw new Error(error.message || 'Failed to delete gantt chart');
    }
  },
};
