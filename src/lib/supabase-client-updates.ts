// Client Updates utilities for RNEXPRO
import { supabase } from './supabase';

export interface ClientUpdate {
  id: string;
  job_id: string;
  created_by: string | null;
  update_date: string;
  progress_status: 'on_track' | 'delayed' | 'ahead' | 'at_risk';
  executive_summary: string;
  created_at: string;
  updated_at: string;
  creator?: {
    name: string;
    role: string;
  };
  photos?: ClientUpdatePhoto[];
}

export interface ClientUpdatePhoto {
  id: string;
  update_id: string;
  file_url: string;
  caption: string | null;
  created_at: string;
}

export interface CalendarEvent {
  id: string;
  job_id: string;
  start_date: string;
  end_date: string;
  event_type: 'client_update' | 'schedule' | 'milestone' | 'extension';
  title: string;
  description: string | null;
  status: string;
  created_by: string | null;
  created_at: string;
}

export const clientUpdateUtils = {
  /**
   * Fetch all client updates for a job
   */
  fetchClientUpdatesByJob: async (jobId: string): Promise<ClientUpdate[]> => {
    try {
      const { data, error } = await supabase
        .from('client_updates')
        .select(`
          *,
          creator:users!client_updates_created_by_fkey(name, role),
          photos:client_update_photos(*)
        `)
        .eq('job_id', jobId)
        .order('update_date', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching client updates:', error);
      throw error;
    }
  },

  /**
   * Fetch a single client update by ID
   */
  fetchClientUpdateById: async (updateId: string): Promise<ClientUpdate | null> => {
    try {
      const { data, error } = await supabase
        .from('client_updates')
        .select(`
          *,
          creator:users!client_updates_created_by_fkey(name, role),
          photos:client_update_photos(*)
        `)
        .eq('id', updateId)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error fetching client update:', error);
      throw error;
    }
  },

  /**
   * Create a new client update
   */
  createClientUpdate: async (updateData: {
    job_id: string;
    created_by: string;
    update_date: string;
    progress_status: string;
    executive_summary: string;
  }): Promise<ClientUpdate> => {
    try {
      const { data, error } = await supabase
        .from('client_updates')
        .insert([updateData])
        .select(`
          *,
          creator:users!client_updates_created_by_fkey(name, role)
        `)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error creating client update:', error);
      throw error;
    }
  },

  /**
   * Update an existing client update
   */
  updateClientUpdate: async (
    updateId: string,
    updateData: Partial<ClientUpdate>
  ): Promise<ClientUpdate> => {
    try {
      const { data, error } = await supabase
        .from('client_updates')
        .update({
          ...updateData,
          updated_at: new Date().toISOString(),
        })
        .eq('id', updateId)
        .select(`
          *,
          creator:users!client_updates_created_by_fkey(name, role)
        `)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error updating client update:', error);
      throw error;
    }
  },

  /**
   * Delete a client update
   */
  deleteClientUpdate: async (updateId: string): Promise<void> => {
    try {
      const { error } = await supabase
        .from('client_updates')
        .delete()
        .eq('id', updateId);

      if (error) throw error;
    } catch (error) {
      console.error('Error deleting client update:', error);
      throw error;
    }
  },

  /**
   * Add photo to client update
   */
  addPhotoToUpdate: async (
    updateId: string,
    fileUrl: string,
    caption?: string
  ): Promise<ClientUpdatePhoto> => {
    try {
      const { data, error } = await supabase
        .from('client_update_photos')
        .insert([{
          update_id: updateId,
          file_url: fileUrl,
          caption: caption || null,
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error adding photo to update:', error);
      throw error;
    }
  },

  /**
   * Delete photo from client update
   */
  deletePhotoFromUpdate: async (photoId: string): Promise<void> => {
    try {
      const { error } = await supabase
        .from('client_update_photos')
        .delete()
        .eq('id', photoId);

      if (error) throw error;
    } catch (error) {
      console.error('Error deleting photo:', error);
      throw error;
    }
  },

  /**
   * Fetch calendar events for a job within a date range
   * This combines client updates and other calendar events
   */
  fetchCalendarEvents: async (
    jobId: string,
    startDate: string,
    endDate: string
  ): Promise<CalendarEvent[]> => {
    try {
      // For now, just fetch client updates
      // In the future, this can be expanded to include other event types
      const { data, error } = await supabase
        .from('client_updates')
        .select('*')
        .eq('job_id', jobId)
        .gte('update_date', startDate)
        .lte('update_date', endDate)
        .order('update_date', { ascending: true });

      if (error) throw error;

      // Transform to CalendarEvent format
      const events: CalendarEvent[] = (data || []).map(update => ({
        id: update.id,
        job_id: update.job_id,
        start_date: update.update_date,
        end_date: update.update_date,
        event_type: 'client_update' as const,
        title: `Client Update - ${update.progress_status.replace('_', ' ')}`,
        description: update.executive_summary,
        status: update.progress_status,
        created_by: update.created_by,
        created_at: update.created_at,
      }));

      return events;
    } catch (error) {
      console.error('Error fetching calendar events:', error);
      throw error;
    }
  },

  /**
   * Fetch client updates for a specific month
   */
  fetchClientUpdatesForMonth: async (
    jobId: string,
    year: number,
    month: number
  ): Promise<ClientUpdate[]> => {
    try {
      const startDate = new Date(year, month, 1).toISOString().split('T')[0];
      const endDate = new Date(year, month + 1, 0).toISOString().split('T')[0];

      const { data, error } = await supabase
        .from('client_updates')
        .select(`
          *,
          creator:users!client_updates_created_by_fkey(name, role)
        `)
        .eq('job_id', jobId)
        .gte('update_date', startDate)
        .lte('update_date', endDate)
        .order('update_date', { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching client updates for month:', error);
      throw error;
    }
  },

  /**
   * Get progress status color for UI
   */
  getProgressStatusColor: (status: string): string => {
    switch (status) {
      case 'on_track':
        return 'bg-green-600 border-green-700';
      case 'ahead':
        return 'bg-blue-600 border-blue-700';
      case 'delayed':
        return 'bg-orange-600 border-orange-700';
      case 'at_risk':
        return 'bg-red-600 border-red-700';
      default:
        return 'bg-gray-600 border-gray-700';
    }
  },

  /**
   * Get progress status label for UI
   */
  getProgressStatusLabel: (status: string): string => {
    switch (status) {
      case 'on_track':
        return 'On Track';
      case 'ahead':
        return 'Ahead of Schedule';
      case 'delayed':
        return 'Delayed';
      case 'at_risk':
        return 'At Risk';
      default:
        return status;
    }
  },
};
