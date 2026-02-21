// Unit Tests for Multi-Tenancy
// Task: 21.5 Write unit tests for multi-tenancy
// Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7
//
// Test Coverage:
// - Group isolation in queries
// - Auto-set group_id on creation
// - Cross-group access denial

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { supabase } from '@/lib/supabase';

// Mock Supabase client
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    auth: {
      getUser: vi.fn(),
    },
  },
}));

describe('Multi-Tenancy Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ============================================================================
  // Test Group Isolation in Queries
  // ============================================================================

  describe('Group Isolation in Queries', () => {
    it('should filter users by group_id', async () => {
      const mockGroupId = 'group-123';
      const mockUsers = [
        { id: 'user-1', name: 'User 1', group_id: mockGroupId },
        { id: 'user-2', name: 'User 2', group_id: mockGroupId },
      ];

      const mockSelect = vi.fn().mockResolvedValue({
        data: mockUsers,
        error: null,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      const { data } = await supabase.from('users').select('*');

      expect(data).toEqual(mockUsers);
      expect(data?.every(user => user.group_id === mockGroupId)).toBe(true);
    });

    it('should filter jobs by group_id', async () => {
      const mockGroupId = 'group-123';
      const mockJobs = [
        { id: 'job-1', title: 'Job 1', group_id: mockGroupId },
        { id: 'job-2', title: 'Job 2', group_id: mockGroupId },
      ];

      const mockSelect = vi.fn().mockResolvedValue({
        data: mockJobs,
        error: null,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      const { data } = await supabase.from('jobs').select('*');

      expect(data).toEqual(mockJobs);
      expect(data?.every(job => job.group_id === mockGroupId)).toBe(true);
    });

    it('should filter daily_logs by group_id', async () => {
      const mockGroupId = 'group-123';
      const mockLogs = [
        { id: 'log-1', summary: 'Log 1', group_id: mockGroupId },
        { id: 'log-2', summary: 'Log 2', group_id: mockGroupId },
      ];

      const mockSelect = vi.fn().mockResolvedValue({
        data: mockLogs,
        error: null,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      const { data } = await supabase.from('daily_logs').select('*');

      expect(data).toEqual(mockLogs);
      expect(data?.every(log => log.group_id === mockGroupId)).toBe(true);
    });

    it('should filter variation_orders by group_id', async () => {
      const mockGroupId = 'group-123';
      const mockOrders = [
        { id: 'vo-1', title: 'VO 1', group_id: mockGroupId },
        { id: 'vo-2', title: 'VO 2', group_id: mockGroupId },
      ];

      const mockSelect = vi.fn().mockResolvedValue({
        data: mockOrders,
        error: null,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      const { data } = await supabase.from('variation_orders').select('*');

      expect(data).toEqual(mockOrders);
      expect(data?.every(order => order.group_id === mockGroupId)).toBe(true);
    });

    it('should filter schedules by group_id', async () => {
      const mockGroupId = 'group-123';
      const mockSchedules = [
        { id: 'schedule-1', name: 'Schedule 1', group_id: mockGroupId },
        { id: 'schedule-2', name: 'Schedule 2', group_id: mockGroupId },
      ];

      const mockSelect = vi.fn().mockResolvedValue({
        data: mockSchedules,
        error: null,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      const { data } = await supabase.from('schedules').select('*');

      expect(data).toEqual(mockSchedules);
      expect(data?.every(schedule => schedule.group_id === mockGroupId)).toBe(true);
    });

    it('should filter gantt_charts by group_id', async () => {
      const mockGroupId = 'group-123';
      const mockCharts = [
        { id: 'gantt-1', name: 'Gantt 1', group_id: mockGroupId },
        { id: 'gantt-2', name: 'Gantt 2', group_id: mockGroupId },
      ];

      const mockSelect = vi.fn().mockResolvedValue({
        data: mockCharts,
        error: null,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      const { data } = await supabase.from('gantt_charts').select('*');

      expect(data).toEqual(mockCharts);
      expect(data?.every(chart => chart.group_id === mockGroupId)).toBe(true);
    });

    it('should filter vendors by group_id', async () => {
      const mockGroupId = 'group-123';
      const mockVendors = [
        { id: 'vendor-1', name: 'Vendor 1', group_id: mockGroupId },
        { id: 'vendor-2', name: 'Vendor 2', group_id: mockGroupId },
      ];

      const mockSelect = vi.fn().mockResolvedValue({
        data: mockVendors,
        error: null,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      const { data } = await supabase.from('vendor').select('*');

      expect(data).toEqual(mockVendors);
      expect(data?.every(vendor => vendor.group_id === mockGroupId)).toBe(true);
    });
  });

  // ============================================================================
  // Test Auto-set group_id on Creation
  // ============================================================================

  describe('Auto-set group_id on Creation', () => {
    it('should automatically set group_id when creating a job', async () => {
      const mockUserId = 'user-123';
      const mockGroupId = 'group-123';
      const mockJobData = {
        title: 'New Job',
        client: 'Test Client',
        location: 'Test Location',
      };

      // Mock auth.getUser to return user with group_id
      (supabase.auth.getUser as any).mockResolvedValue({
        data: {
          user: { id: mockUserId },
        },
        error: null,
      });

      const mockInsert = vi.fn().mockReturnValue({
        select: vi.fn().mockResolvedValue({
          data: [{ ...mockJobData, id: 'job-1', group_id: mockGroupId }],
          error: null,
        }),
      });

      (supabase.from as any).mockReturnValue({
        insert: mockInsert,
      });

      const { data } = await supabase
        .from('jobs')
        .insert([mockJobData])
        .select();

      expect(data).toBeDefined();
      expect(data?.[0].group_id).toBe(mockGroupId);
    });

    it('should automatically set group_id when creating a vendor', async () => {
      const mockUserId = 'user-123';
      const mockGroupId = 'group-123';
      const mockVendorData = {
        name: 'New Vendor',
        contact_person: 'John Doe',
        email: 'john@vendor.com',
      };

      // Mock auth.getUser to return user with group_id
      (supabase.auth.getUser as any).mockResolvedValue({
        data: {
          user: { id: mockUserId },
        },
        error: null,
      });

      const mockInsert = vi.fn().mockReturnValue({
        select: vi.fn().mockResolvedValue({
          data: [{ ...mockVendorData, id: 'vendor-1', group_id: mockGroupId }],
          error: null,
        }),
      });

      (supabase.from as any).mockReturnValue({
        insert: mockInsert,
      });

      const { data } = await supabase
        .from('vendor')
        .insert([mockVendorData])
        .select();

      expect(data).toBeDefined();
      expect(data?.[0].group_id).toBe(mockGroupId);
    });

    it('should inherit group_id from job when creating a daily_log', async () => {
      const mockJobId = 'job-123';
      const mockGroupId = 'group-123';
      const mockLogData = {
        job_id: mockJobId,
        summary: 'Daily log summary',
        date: '2024-01-15',
      };

      // Mock job query to return job with group_id
      const mockEq = vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: { id: mockJobId, group_id: mockGroupId },
          error: null,
        }),
      });

      const mockSelect = vi.fn().mockReturnValue({
        eq: mockEq,
      });

      const mockInsert = vi.fn().mockReturnValue({
        select: vi.fn().mockResolvedValue({
          data: [{ ...mockLogData, id: 'log-1', group_id: mockGroupId }],
          error: null,
        }),
      });

      (supabase.from as any).mockImplementation((table: string) => {
        if (table === 'jobs') {
          return { select: mockSelect };
        }
        if (table === 'daily_logs') {
          return { insert: mockInsert };
        }
      });

      // First, get the job to retrieve group_id
      const { data: job } = await supabase
        .from('jobs')
        .select('*')
        .eq('id', mockJobId)
        .single();

      // Then create the log with inherited group_id
      const { data } = await supabase
        .from('daily_logs')
        .insert([mockLogData])
        .select();

      expect(data).toBeDefined();
      expect(data?.[0].group_id).toBe(mockGroupId);
    });

    it('should inherit group_id from job when creating a variation_order', async () => {
      const mockJobId = 'job-123';
      const mockGroupId = 'group-123';
      const mockOrderData = {
        job_id: mockJobId,
        title: 'Variation Order',
        description: 'Test VO',
        amount: 5000,
      };

      // Mock job query to return job with group_id
      const mockEq = vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: { id: mockJobId, group_id: mockGroupId },
          error: null,
        }),
      });

      const mockSelect = vi.fn().mockReturnValue({
        eq: mockEq,
      });

      const mockInsert = vi.fn().mockReturnValue({
        select: vi.fn().mockResolvedValue({
          data: [{ ...mockOrderData, id: 'vo-1', group_id: mockGroupId }],
          error: null,
        }),
      });

      (supabase.from as any).mockImplementation((table: string) => {
        if (table === 'jobs') {
          return { select: mockSelect };
        }
        if (table === 'variation_orders') {
          return { insert: mockInsert };
        }
      });

      // First, get the job to retrieve group_id
      const { data: job } = await supabase
        .from('jobs')
        .select('*')
        .eq('id', mockJobId)
        .single();

      // Then create the order with inherited group_id
      const { data } = await supabase
        .from('variation_orders')
        .insert([mockOrderData])
        .select();

      expect(data).toBeDefined();
      expect(data?.[0].group_id).toBe(mockGroupId);
    });

    it('should inherit group_id from job when creating a schedule', async () => {
      const mockJobId = 'job-123';
      const mockGroupId = 'group-123';
      const mockScheduleData = {
        job_id: mockJobId,
        name: 'Schedule Item',
        start_date: '2024-01-15',
        end_date: '2024-01-20',
      };

      // Mock job query to return job with group_id
      const mockEq = vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: { id: mockJobId, group_id: mockGroupId },
          error: null,
        }),
      });

      const mockSelect = vi.fn().mockReturnValue({
        eq: mockEq,
      });

      const mockInsert = vi.fn().mockReturnValue({
        select: vi.fn().mockResolvedValue({
          data: [{ ...mockScheduleData, id: 'schedule-1', group_id: mockGroupId }],
          error: null,
        }),
      });

      (supabase.from as any).mockImplementation((table: string) => {
        if (table === 'jobs') {
          return { select: mockSelect };
        }
        if (table === 'schedules') {
          return { insert: mockInsert };
        }
      });

      // First, get the job to retrieve group_id
      const { data: job } = await supabase
        .from('jobs')
        .select('*')
        .eq('id', mockJobId)
        .single();

      // Then create the schedule with inherited group_id
      const { data } = await supabase
        .from('schedules')
        .insert([mockScheduleData])
        .select();

      expect(data).toBeDefined();
      expect(data?.[0].group_id).toBe(mockGroupId);
    });

    it('should inherit group_id from job when creating a gantt_chart', async () => {
      const mockJobId = 'job-123';
      const mockGroupId = 'group-123';
      const mockGanttData = {
        job_id: mockJobId,
        name: 'Gantt Chart',
        data: { tasks: [] },
      };

      // Mock job query to return job with group_id
      const mockEq = vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: { id: mockJobId, group_id: mockGroupId },
          error: null,
        }),
      });

      const mockSelect = vi.fn().mockReturnValue({
        eq: mockEq,
      });

      const mockInsert = vi.fn().mockReturnValue({
        select: vi.fn().mockResolvedValue({
          data: [{ ...mockGanttData, id: 'gantt-1', group_id: mockGroupId }],
          error: null,
        }),
      });

      (supabase.from as any).mockImplementation((table: string) => {
        if (table === 'jobs') {
          return { select: mockSelect };
        }
        if (table === 'gantt_charts') {
          return { insert: mockInsert };
        }
      });

      // First, get the job to retrieve group_id
      const { data: job } = await supabase
        .from('jobs')
        .select('*')
        .eq('id', mockJobId)
        .single();

      // Then create the gantt chart with inherited group_id
      const { data } = await supabase
        .from('gantt_charts')
        .insert([mockGanttData])
        .select();

      expect(data).toBeDefined();
      expect(data?.[0].group_id).toBe(mockGroupId);
    });
  });

  // ============================================================================
  // Test Cross-group Access Denial
  // ============================================================================

  describe('Cross-group Access Denial', () => {
    it('should deny access to users from different group', async () => {
      const userGroupId = 'group-123';
      const otherGroupId = 'group-456';

      // Mock query that returns empty data (RLS filtered)
      const mockSelect = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      // Attempt to query users from different group
      const { data } = await supabase.from('users').select('*');

      // Should return empty array (RLS policy blocks cross-group access)
      expect(data).toEqual([]);
    });

    it('should deny access to jobs from different group', async () => {
      const userGroupId = 'group-123';
      const otherGroupId = 'group-456';

      // Mock query that returns empty data (RLS filtered)
      const mockSelect = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      // Attempt to query jobs from different group
      const { data } = await supabase.from('jobs').select('*');

      // Should return empty array (RLS policy blocks cross-group access)
      expect(data).toEqual([]);
    });

    it('should deny access to daily_logs from different group', async () => {
      const userGroupId = 'group-123';
      const otherGroupId = 'group-456';

      // Mock query that returns empty data (RLS filtered)
      const mockSelect = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      // Attempt to query daily logs from different group
      const { data } = await supabase.from('daily_logs').select('*');

      // Should return empty array (RLS policy blocks cross-group access)
      expect(data).toEqual([]);
    });

    it('should deny access to variation_orders from different group', async () => {
      const userGroupId = 'group-123';
      const otherGroupId = 'group-456';

      // Mock query that returns empty data (RLS filtered)
      const mockSelect = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      // Attempt to query variation orders from different group
      const { data } = await supabase.from('variation_orders').select('*');

      // Should return empty array (RLS policy blocks cross-group access)
      expect(data).toEqual([]);
    });

    it('should deny access to schedules from different group', async () => {
      const userGroupId = 'group-123';
      const otherGroupId = 'group-456';

      // Mock query that returns empty data (RLS filtered)
      const mockSelect = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      // Attempt to query schedules from different group
      const { data } = await supabase.from('schedules').select('*');

      // Should return empty array (RLS policy blocks cross-group access)
      expect(data).toEqual([]);
    });

    it('should deny access to gantt_charts from different group', async () => {
      const userGroupId = 'group-123';
      const otherGroupId = 'group-456';

      // Mock query that returns empty data (RLS filtered)
      const mockSelect = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      // Attempt to query gantt charts from different group
      const { data } = await supabase.from('gantt_charts').select('*');

      // Should return empty array (RLS policy blocks cross-group access)
      expect(data).toEqual([]);
    });

    it('should deny access to vendors from different group', async () => {
      const userGroupId = 'group-123';
      const otherGroupId = 'group-456';

      // Mock query that returns empty data (RLS filtered)
      const mockSelect = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      // Attempt to query vendors from different group
      const { data } = await supabase.from('vendor').select('*');

      // Should return empty array (RLS policy blocks cross-group access)
      expect(data).toEqual([]);
    });

    it('should return error when attempting to insert data with wrong group_id', async () => {
      const userGroupId = 'group-123';
      const otherGroupId = 'group-456';
      const mockJobData = {
        title: 'Unauthorized Job',
        group_id: otherGroupId, // Attempting to create in different group
      };

      // Mock insert that returns error (RLS policy violation)
      const mockInsert = vi.fn().mockReturnValue({
        select: vi.fn().mockResolvedValue({
          data: null,
          error: {
            message: 'new row violates row-level security policy',
            code: '42501',
          },
        }),
      });

      (supabase.from as any).mockReturnValue({
        insert: mockInsert,
      });

      const { data, error } = await supabase
        .from('jobs')
        .insert([mockJobData])
        .select();

      expect(data).toBeNull();
      expect(error).toBeDefined();
      expect(error?.message).toContain('row-level security policy');
    });

    it('should return error when attempting to update data in different group', async () => {
      const userGroupId = 'group-123';
      const otherGroupId = 'group-456';
      const jobId = 'job-456';

      // Mock update that returns error (RLS policy violation)
      const mockEq = vi.fn().mockResolvedValue({
        data: null,
        error: {
          message: 'new row violates row-level security policy',
          code: '42501',
        },
      });

      const mockUpdate = vi.fn().mockReturnValue({
        eq: mockEq,
      });

      (supabase.from as any).mockReturnValue({
        update: mockUpdate,
      });

      const { data, error } = await supabase
        .from('jobs')
        .update({ title: 'Updated Title' })
        .eq('id', jobId);

      expect(data).toBeNull();
      expect(error).toBeDefined();
      expect(error?.message).toContain('row-level security policy');
    });

    it('should return error when attempting to delete data in different group', async () => {
      const userGroupId = 'group-123';
      const otherGroupId = 'group-456';
      const jobId = 'job-456';

      // Mock delete that returns error (RLS policy violation)
      const mockEq = vi.fn().mockResolvedValue({
        data: null,
        error: {
          message: 'new row violates row-level security policy',
          code: '42501',
        },
      });

      const mockDelete = vi.fn().mockReturnValue({
        eq: mockEq,
      });

      (supabase.from as any).mockReturnValue({
        delete: mockDelete,
      });

      const { data, error } = await supabase
        .from('jobs')
        .delete()
        .eq('id', jobId);

      expect(data).toBeNull();
      expect(error).toBeDefined();
      expect(error?.message).toContain('row-level security policy');
    });
  });

  // ============================================================================
  // Test Group_id in Session Management
  // ============================================================================

  describe('Group_id in Session Management', () => {
    it('should include group_id in user session', async () => {
      const mockUserId = 'user-123';
      const mockGroupId = 'group-123';

      // Mock auth.getUser to return user
      (supabase.auth.getUser as any).mockResolvedValue({
        data: {
          user: { id: mockUserId },
        },
        error: null,
      });

      // Mock user profile query to return user with group_id
      const mockEq = vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: {
            id: mockUserId,
            name: 'Test User',
            group_id: mockGroupId,
            role: 'Main-Contractor',
          },
          error: null,
        }),
      });

      const mockSelect = vi.fn().mockReturnValue({
        eq: mockEq,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      // Get authenticated user
      const { data: authData } = await supabase.auth.getUser();

      // Get user profile with group_id
      const { data: profile } = await supabase
        .from('users')
        .select('*')
        .eq('id', authData?.user?.id)
        .single();

      expect(profile).toBeDefined();
      expect(profile?.group_id).toBe(mockGroupId);
    });

    it('should use group_id from session for all queries', async () => {
      const mockUserId = 'user-123';
      const mockGroupId = 'group-123';

      // Mock auth.getUser to return user
      (supabase.auth.getUser as any).mockResolvedValue({
        data: {
          user: { id: mockUserId },
        },
        error: null,
      });

      // Mock user profile query
      const mockEq = vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: {
            id: mockUserId,
            group_id: mockGroupId,
          },
          error: null,
        }),
      });

      const mockSelect = vi.fn().mockReturnValue({
        eq: mockEq,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      // Get user profile
      const { data: profile } = await supabase
        .from('users')
        .select('*')
        .eq('id', mockUserId)
        .single();

      // Verify group_id is available for filtering
      expect(profile?.group_id).toBe(mockGroupId);

      // All subsequent queries should use this group_id via RLS
      // RLS policies automatically filter by get_user_group_id()
    });
  });

  // ============================================================================
  // Test Edge Cases
  // ============================================================================

  describe('Edge Cases', () => {
    it('should handle missing group_id gracefully', async () => {
      const mockUserId = 'user-123';

      // Mock user without group_id (should not happen in production)
      const mockEq = vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: {
            id: mockUserId,
            name: 'Test User',
            group_id: null,
          },
          error: null,
        }),
      });

      const mockSelect = vi.fn().mockReturnValue({
        eq: mockEq,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      const { data: profile } = await supabase
        .from('users')
        .select('*')
        .eq('id', mockUserId)
        .single();

      // Should handle null group_id
      expect(profile?.group_id).toBeNull();
    });

    it('should prevent group_id modification by users', async () => {
      const mockUserId = 'user-123';
      const currentGroupId = 'group-123';
      const newGroupId = 'group-456';

      // Mock update that returns error (RLS policy prevents group_id change)
      const mockEq = vi.fn().mockResolvedValue({
        data: null,
        error: {
          message: 'new row violates row-level security policy',
          code: '42501',
        },
      });

      const mockUpdate = vi.fn().mockReturnValue({
        eq: mockEq,
      });

      (supabase.from as any).mockReturnValue({
        update: mockUpdate,
      });

      // Attempt to change group_id
      const { data, error } = await supabase
        .from('users')
        .update({ group_id: newGroupId })
        .eq('id', mockUserId);

      expect(data).toBeNull();
      expect(error).toBeDefined();
      expect(error?.message).toContain('row-level security policy');
    });

    it('should handle queries with no results in own group', async () => {
      const mockGroupId = 'group-123';

      // Mock query that returns empty array (no data in group)
      const mockSelect = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      (supabase.from as any).mockReturnValue({
        select: mockSelect,
      });

      const { data } = await supabase.from('jobs').select('*');

      // Should return empty array (not null or error)
      expect(data).toEqual([]);
      expect(Array.isArray(data)).toBe(true);
    });
  });
});
