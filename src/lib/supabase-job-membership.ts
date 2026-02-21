// Job membership utilities for strict job-based access control
import { supabase } from './supabase';

export interface JobMember {
  id: string;
  job_id: string;
  user_id: string;
  role: string;
  assigned_at: string;
  assigned_by: string | null;
  user?: {
    name: string;
    role: string;
  };
}

export const jobMembershipUtils = {
  /**
   * Fetch jobs based on user role and membership
   * Main-Contractors see all jobs
   * Other roles see only assigned jobs
   */
  fetchAccessibleJobs: async (userId: string, userRole: string) => {
    try {
      if (userRole === 'Main-Contractor') {
        // Main-Contractors can see all jobs
        const { data, error } = await supabase
          .from('jobs')
          .select(`
            *,
            schedule:schedules(name)
          `)
          .order('created_at', { ascending: false });

        if (error) throw error;
        return data || [];
      } else {
        // Other roles can only see jobs they're assigned to
        // First get the job IDs the user is assigned to
        const { data: membershipData, error: membershipError } = await supabase
          .from('job_members')
          .select('job_id')
          .eq('user_id', userId);

        if (membershipError) throw membershipError;

        const jobIds = membershipData?.map(m => m.job_id) || [];

        // If no assignments, return empty array
        if (jobIds.length === 0) {
          return [];
        }

        // Fetch jobs the user is assigned to
        const { data, error } = await supabase
          .from('jobs')
          .select(`
            *,
            schedule:schedules(name)
          `)
          .in('id', jobIds)
          .order('created_at', { ascending: false });

        if (error) throw error;
        return data || [];
      }
    } catch (error) {
      console.error('Error fetching accessible jobs:', error);
      throw error;
    }
  },

  /**
   * Check if a user has access to a specific job
   */
  checkJobAccess: async (userId: string, jobId: string, userRole: string): Promise<boolean> => {
    try {
      // Main-Contractors have access to all jobs
      if (userRole === 'Main-Contractor') {
        return true;
      }

      // Check if user is assigned to the job
      const { data, error } = await supabase
        .from('job_members')
        .select('id')
        .eq('job_id', jobId)
        .eq('user_id', userId)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
        throw error;
      }

      return !!data;
    } catch (error) {
      console.error('Error checking job access:', error);
      return false;
    }
  },

  /**
   * Fetch members assigned to a job
   * Only Main-Contractors and assigned users can view members
   */
  fetchJobMembers: async (jobId: string): Promise<JobMember[]> => {
    try {
      const { data, error } = await supabase
        .from('job_members')
        .select(`
          *,
          user:users!job_members_user_id_fkey(name, role)
        `)
        .eq('job_id', jobId)
        .order('assigned_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching job members:', error);
      throw error;
    }
  },

  /**
   * Assign a user to a job
   * Only Main-Contractors can assign users
   */
  assignUserToJob: async (jobId: string, userId: string, role: string, assignedBy: string) => {
    try {
      const { data, error } = await supabase
        .from('job_members')
        .insert([{
          job_id: jobId,
          user_id: userId,
          role: role,
          assigned_by: assignedBy
        }])
        .select(`
          *,
          user:users!job_members_user_id_fkey(name, role)
        `)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error assigning user to job:', error);
      throw error;
    }
  },

  /**
   * Remove a user from a job
   * Only Main-Contractors can remove users
   */
  removeUserFromJob: async (jobId: string, userId: string) => {
    try {
      const { error } = await supabase
        .from('job_members')
        .delete()
        .eq('job_id', jobId)
        .eq('user_id', userId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error removing user from job:', error);
      throw error;
    }
  },

  /**
   * Fetch all users available for assignment
   * Returns users not yet assigned to the job
   */
  fetchAvailableUsersForJob: async (jobId: string) => {
    try {
      // Get all users
      const { data: allUsers, error: usersError } = await supabase
        .from('users')
        .select('id, name, role')
        .order('name');

      if (usersError) throw usersError;

      // Get already assigned users
      const { data: assignedUsers, error: assignedError } = await supabase
        .from('job_members')
        .select('user_id')
        .eq('job_id', jobId);

      if (assignedError) throw assignedError;

      // Filter out already assigned users
      const assignedUserIds = new Set(assignedUsers?.map(m => m.user_id) || []);
      const availableUsers = allUsers?.filter(u => !assignedUserIds.has(u.id)) || [];

      return availableUsers;
    } catch (error) {
      console.error('Error fetching available users:', error);
      throw error;
    }
  },

  /**
   * Create job with automatic creator assignment
   * The trigger will auto-assign the creator, but we return the job with membership info
   */
  createJobWithMembership: async (jobData: any, creatorId: string) => {
    try {
      // Create the job (trigger will auto-assign creator)
      const { data: job, error: jobError } = await supabase
        .from('jobs')
        .insert([jobData])
        .select()
        .single();

      if (jobError) throw jobError;

      // The trigger should have auto-assigned the creator
      // Verify the assignment was created
      const { data: membership, error: membershipError } = await supabase
        .from('job_members')
        .select('*')
        .eq('job_id', job.id)
        .eq('user_id', creatorId)
        .single();

      if (membershipError) {
        console.warn('Auto-assignment may have failed, manually assigning:', membershipError);
        // Fallback: manually assign if trigger failed
        await supabase
          .from('job_members')
          .insert([{
            job_id: job.id,
            user_id: creatorId,
            role: 'Main-Contractor',
            assigned_by: creatorId
          }]);
      }

      return job;
    } catch (error) {
      console.error('Error creating job with membership:', error);
      throw error;
    }
  }
};
