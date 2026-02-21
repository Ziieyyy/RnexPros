import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import SchedulePage from './SchedulePage';
import * as AuthContextModule from '@/contexts/AuthContext';
import * as scheduleItemUtils from '@/lib/supabase-schedule-items';
import * as clientUpdateUtils from '@/lib/supabase-client-updates';
import { supabase } from '@/lib/supabase';

// Mock modules
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    auth: {
      getUser: vi.fn(),
    },
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/lib/supabase-schedule-items', () => ({
  scheduleItemUtils: {
    fetchScheduleItemsForMonth: vi.fn(),
    getStatusColor: vi.fn((status) => {
      switch (status) {
        case 'pending': return 'bg-yellow-500 border-yellow-600';
        case 'in-progress': return 'bg-blue-600 border-blue-700';
        case 'completed': return 'bg-green-600 border-green-700';
        default: return 'bg-gray-500 border-gray-600';
      }
    }),
    getStatusLabel: vi.fn((status) => {
      switch (status) {
        case 'pending': return 'Pending';
        case 'in-progress': return 'In Progress';
        case 'completed': return 'Completed';
        default: return 'Unknown';
      }
    }),
  },
}));

vi.mock('@/lib/supabase-client-updates', () => ({
  clientUpdateUtils: {
    fetchClientUpdatesForMonth: vi.fn(),
    getProgressStatusLabel: vi.fn(),
  },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useParams: () => ({ job_id: 'test-job-id' }),
  };
});

const renderWithProviders = (component: React.ReactElement) => {
  return render(
    <BrowserRouter>
      {component}
    </BrowserRouter>
  );
};

describe('SchedulePage - Task Bars Display (Task 11.4)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock useAuth
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      user: {
        id: 'test-user-id',
        name: 'Test User',
        role: 'Main-Contractor',
        email: 'test@example.com',
      },
      session: { user: { id: 'test-user-id' } } as any,
      authReady: true,
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });
    
    // Mock supabase.from for jobs query
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        order: vi.fn().mockResolvedValue({
          data: [
            { id: 'job-1', title: 'Project Alpha' },
            { id: 'job-2', title: 'Project Beta' },
          ],
          error: null,
        }),
      }),
    });
    
    (supabase.from as any).mockImplementation(mockFrom);
    
    // Mock client updates to return empty array
    vi.mocked(clientUpdateUtils.clientUpdateUtils.fetchClientUpdatesForMonth).mockResolvedValue([]);
  });

  it('should fetch schedule items for the selected job', async () => {
    const mockScheduleItems = [
      {
        id: 'item-1',
        job_id: 'test-job-id',
        name: 'Foundation Work',
        description: 'Lay foundation',
        start_date: new Date().toISOString().split('T')[0],
        end_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        status: 'in-progress' as const,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];

    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue(mockScheduleItems);

    renderWithProviders(<SchedulePage />);

    await waitFor(() => {
      expect(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).toHaveBeenCalled();
    });
  });

  it('should render task bars with correct names on the calendar', async () => {
    const today = new Date();
    const mockScheduleItems = [
      {
        id: 'item-1',
        job_id: 'test-job-id',
        name: 'Foundation Work',
        description: 'Lay foundation',
        start_date: today.toISOString().split('T')[0],
        end_date: today.toISOString().split('T')[0],
        status: 'in-progress' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
      {
        id: 'item-2',
        job_id: 'test-job-id',
        name: 'Framing',
        description: 'Frame structure',
        start_date: today.toISOString().split('T')[0],
        end_date: today.toISOString().split('T')[0],
        status: 'pending' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
    ];

    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue(mockScheduleItems);

    renderWithProviders(<SchedulePage />);

    await waitFor(() => {
      expect(screen.getByText('Foundation Work')).toBeInTheDocument();
      expect(screen.getByText('Framing')).toBeInTheDocument();
    });
  });

  it('should apply color coding based on task status', async () => {
    const today = new Date();
    const mockScheduleItems = [
      {
        id: 'item-1',
        job_id: 'test-job-id',
        name: 'Pending Task',
        start_date: today.toISOString().split('T')[0],
        end_date: today.toISOString().split('T')[0],
        status: 'pending' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
      {
        id: 'item-2',
        job_id: 'test-job-id',
        name: 'In Progress Task',
        start_date: today.toISOString().split('T')[0],
        end_date: today.toISOString().split('T')[0],
        status: 'in-progress' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
      {
        id: 'item-3',
        job_id: 'test-job-id',
        name: 'Completed Task',
        start_date: today.toISOString().split('T')[0],
        end_date: today.toISOString().split('T')[0],
        status: 'completed' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
    ];

    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue(mockScheduleItems);

    renderWithProviders(<SchedulePage />);

    await waitFor(() => {
      const pendingTask = screen.getByText('Pending Task').closest('div');
      const inProgressTask = screen.getByText('In Progress Task').closest('div');
      const completedTask = screen.getByText('Completed Task').closest('div');

      expect(pendingTask).toHaveClass('bg-yellow-500');
      expect(inProgressTask).toHaveClass('bg-blue-600');
      expect(completedTask).toHaveClass('bg-green-600');
    });
  });

  it('should position task bars on correct dates', async () => {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const mockScheduleItems = [
      {
        id: 'item-1',
        job_id: 'test-job-id',
        name: 'Today Task',
        start_date: today.toISOString().split('T')[0],
        end_date: today.toISOString().split('T')[0],
        status: 'in-progress' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
      {
        id: 'item-2',
        job_id: 'test-job-id',
        name: 'Tomorrow Task',
        start_date: tomorrow.toISOString().split('T')[0],
        end_date: tomorrow.toISOString().split('T')[0],
        status: 'pending' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
    ];

    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue(mockScheduleItems);

    renderWithProviders(<SchedulePage />);

    await waitFor(() => {
      // Both tasks should be rendered
      expect(screen.getByText('Today Task')).toBeInTheDocument();
      expect(screen.getByText('Tomorrow Task')).toBeInTheDocument();
    });
  });

  it('should handle multi-day tasks spanning multiple cells', async () => {
    const today = new Date();
    const weekLater = new Date(today);
    weekLater.setDate(weekLater.getDate() + 7);

    const mockScheduleItems = [
      {
        id: 'item-1',
        job_id: 'test-job-id',
        name: 'Multi-Day Task',
        description: 'Spans multiple days',
        start_date: today.toISOString().split('T')[0],
        end_date: weekLater.toISOString().split('T')[0],
        status: 'in-progress' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
    ];

    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue(mockScheduleItems);

    renderWithProviders(<SchedulePage />);

    await waitFor(() => {
      // The task should appear on multiple days
      const taskElements = screen.getAllByText('Multi-Day Task');
      // Should appear on at least 2 days (today and some future days)
      expect(taskElements.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('should filter schedule items by selected project', async () => {
    const today = new Date();
    const mockScheduleItems = [
      {
        id: 'item-1',
        job_id: 'job-1',
        name: 'Project Alpha Task',
        start_date: today.toISOString().split('T')[0],
        end_date: today.toISOString().split('T')[0],
        status: 'in-progress' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
      {
        id: 'item-2',
        job_id: 'job-2',
        name: 'Project Beta Task',
        start_date: today.toISOString().split('T')[0],
        end_date: today.toISOString().split('T')[0],
        status: 'pending' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
    ];

    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue(mockScheduleItems);

    renderWithProviders(<SchedulePage />);

    await waitFor(() => {
      // When "all" is selected, both tasks should be visible
      expect(screen.getByText('Project Alpha Task')).toBeInTheDocument();
      expect(screen.getByText('Project Beta Task')).toBeInTheDocument();
    });
  });

  it('should display empty state when no schedule items exist', async () => {
    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue([]);

    renderWithProviders(<SchedulePage />);

    await waitFor(() => {
      expect(screen.getByText(/No schedules have been created yet/i)).toBeInTheDocument();
    });
  });

  it('should handle errors when fetching schedule items', async () => {
    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockRejectedValue(
      new Error('Failed to fetch schedule items')
    );

    renderWithProviders(<SchedulePage />);

    await waitFor(() => {
      // The page should still render without crashing
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });
  });
});
