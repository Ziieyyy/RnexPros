import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SchedulePage from './SchedulePage';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import * as scheduleItemUtils from '@/lib/supabase-schedule-items';
import * as clientUpdateUtils from '@/lib/supabase-client-updates';
import userEvent from '@testing-library/user-event';

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
  },
}));
vi.mock('@/lib/supabase-schedule-items');
vi.mock('@/lib/supabase-client-updates');

const mockUseAuth = useAuth as ReturnType<typeof vi.fn>;

describe('SchedulePage - Task Filtering (Requirement 8.3)', () => {
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];

  beforeEach(() => {
    vi.clearAllMocks();

    // Default auth state
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', name: 'Test User', role: 'Main-Contractor' },
      authReady: true,
      session: {},
      logout: vi.fn(),
    });

    // Mock job validation query
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: { id: 'job-1', title: 'Test Job' },
            error: null,
          }),
        }),
        order: vi.fn().mockResolvedValue({
          data: [
            { id: 'job-1', title: 'Project Alpha' },
            { id: 'job-2', title: 'Project Beta' },
            { id: 'job-3', title: 'Project Gamma' },
          ],
          error: null,
        }),
      }),
    });
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(mockFrom);

    // Mock client updates
    vi.mocked(clientUpdateUtils.clientUpdateUtils.fetchClientUpdatesForMonth).mockResolvedValue([]);
    vi.mocked(clientUpdateUtils.clientUpdateUtils.getProgressStatusLabel).mockReturnValue('On Track');
  });

  it('should display "All Projects" option by default', async () => {
    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('All Projects')).toBeInTheDocument();
    });
  });

  it('should populate project filter dropdown with available jobs', async () => {
    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Click on the filter dropdown
    const filterTrigger = screen.getByRole('combobox');
    fireEvent.click(filterTrigger);

    // Wait for dropdown to open and check for project options
    await waitFor(() => {
      expect(screen.getByText('Project Alpha')).toBeInTheDocument();
      expect(screen.getByText('Project Beta')).toBeInTheDocument();
      expect(screen.getByText('Project Gamma')).toBeInTheDocument();
    });
  });

  it('should filter schedule items by selected project', async () => {
    const mockScheduleItems = [
      {
        id: 'item-1',
        job_id: 'job-1',
        name: 'Alpha Task 1',
        start_date: todayStr,
        end_date: todayStr,
        status: 'in-progress' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
      {
        id: 'item-2',
        job_id: 'job-2',
        name: 'Beta Task 1',
        start_date: todayStr,
        end_date: todayStr,
        status: 'pending' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
      {
        id: 'item-3',
        job_id: 'job-1',
        name: 'Alpha Task 2',
        start_date: todayStr,
        end_date: todayStr,
        status: 'completed' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
    ];

    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue(mockScheduleItems);
    vi.mocked(scheduleItemUtils.scheduleItemUtils.getStatusColor).mockImplementation((status) => {
      switch (status) {
        case 'pending': return 'bg-yellow-500 border-yellow-600';
        case 'in-progress': return 'bg-blue-600 border-blue-700';
        case 'completed': return 'bg-green-600 border-green-700';
        default: return 'bg-gray-500 border-gray-600';
      }
    });
    vi.mocked(scheduleItemUtils.scheduleItemUtils.getStatusLabel).mockImplementation((status) => {
      switch (status) {
        case 'pending': return 'Pending';
        case 'in-progress': return 'In Progress';
        case 'completed': return 'Completed';
        default: return 'Unknown';
      }
    });

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    // Wait for all tasks to be displayed initially
    await waitFor(() => {
      expect(screen.getByText('Alpha Task 1')).toBeInTheDocument();
      expect(screen.getByText('Beta Task 1')).toBeInTheDocument();
      expect(screen.getByText('Alpha Task 2')).toBeInTheDocument();
    });

    // Click on the filter dropdown
    const filterTrigger = screen.getByRole('combobox');
    fireEvent.click(filterTrigger);

    // Select "Project Alpha" (job-1)
    await waitFor(() => {
      const alphaOption = screen.getByText('Project Alpha');
      fireEvent.click(alphaOption);
    });

    // Verify only job-1 tasks are visible
    await waitFor(() => {
      expect(screen.getByText('Alpha Task 1')).toBeInTheDocument();
      expect(screen.getByText('Alpha Task 2')).toBeInTheDocument();
      expect(screen.queryByText('Beta Task 1')).not.toBeInTheDocument();
    });
  });

  it('should show all tasks when "All Projects" is selected', async () => {
    const mockScheduleItems = [
      {
        id: 'item-1',
        job_id: 'job-1',
        name: 'Alpha Task',
        start_date: todayStr,
        end_date: todayStr,
        status: 'in-progress' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
      {
        id: 'item-2',
        job_id: 'job-2',
        name: 'Beta Task',
        start_date: todayStr,
        end_date: todayStr,
        status: 'pending' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
    ];

    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue(mockScheduleItems);
    vi.mocked(scheduleItemUtils.scheduleItemUtils.getStatusColor).mockReturnValue('bg-blue-600');
    vi.mocked(scheduleItemUtils.scheduleItemUtils.getStatusLabel).mockReturnValue('In Progress');

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    // Wait for tasks to be displayed
    await waitFor(() => {
      expect(screen.getByText('Alpha Task')).toBeInTheDocument();
      expect(screen.getByText('Beta Task')).toBeInTheDocument();
    });

    // Filter should be set to "All Projects" by default
    expect(screen.getByText('All Projects')).toBeInTheDocument();
  });

  it('should filter client updates by selected project', async () => {
    const mockClientUpdates = [
      {
        id: 'update-1',
        job_id: 'job-1',
        update_date: todayStr,
        executive_summary: 'Alpha update',
        progress_status: 'on_track' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
        created_by: 'user-1',
      },
      {
        id: 'update-2',
        job_id: 'job-2',
        update_date: todayStr,
        executive_summary: 'Beta update',
        progress_status: 'at_risk' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
        created_by: 'user-1',
      },
    ];

    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue([]);
    vi.mocked(clientUpdateUtils.clientUpdateUtils.fetchClientUpdatesForMonth).mockResolvedValue(mockClientUpdates);

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    // Wait for client updates to be displayed
    await waitFor(() => {
      const clientUpdateElements = screen.queryAllByText(/Client Update/);
      expect(clientUpdateElements.length).toBeGreaterThan(0);
    });

    // Both updates should be visible initially (on calendar, not just the button)
    const clientUpdateElements = screen.getAllByText(/Client Update/);
    // Should have at least 3: the button + 2 updates on calendar
    expect(clientUpdateElements.length).toBeGreaterThanOrEqual(3);

    // Click on the filter dropdown
    const filterTrigger = screen.getByRole('combobox');
    fireEvent.click(filterTrigger);

    // Select "Project Alpha" (job-1)
    await waitFor(() => {
      const alphaOption = screen.getByText('Project Alpha');
      fireEvent.click(alphaOption);
    });

    // Verify only job-1 client update is visible
    await waitFor(() => {
      const filteredUpdates = screen.getAllByText(/Client Update/);
      // Should have fewer client updates after filtering
      expect(filteredUpdates.length).toBeLessThan(clientUpdateElements.length);
    });
  });

  it('should update displayed tasks when filter changes', async () => {
    const mockScheduleItems = [
      {
        id: 'item-1',
        job_id: 'job-1',
        name: 'Alpha Task',
        start_date: todayStr,
        end_date: todayStr,
        status: 'in-progress' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
    ];

    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue(mockScheduleItems);
    vi.mocked(scheduleItemUtils.scheduleItemUtils.getStatusColor).mockReturnValue('bg-blue-600');
    vi.mocked(scheduleItemUtils.scheduleItemUtils.getStatusLabel).mockReturnValue('In Progress');

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Alpha Task')).toBeInTheDocument();
    });

    // Change filter to a different project
    const filterTrigger = screen.getByRole('combobox');
    fireEvent.click(filterTrigger);

    await waitFor(() => {
      const betaOption = screen.getByText('Project Beta');
      fireEvent.click(betaOption);
    });

    // Task should disappear since it belongs to job-1, not job-2
    await waitFor(() => {
      expect(screen.queryByText('Alpha Task')).not.toBeInTheDocument();
    });
  });

  it('should show empty state when filtered project has no schedules', async () => {
    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Click on the filter dropdown
    const filterTrigger = screen.getByRole('combobox');
    fireEvent.click(filterTrigger);

    // Select a specific project
    await waitFor(() => {
      const betaOption = screen.getByText('Project Beta');
      fireEvent.click(betaOption);
    });

    // Should show project-specific empty state
    await waitFor(() => {
      expect(screen.getByText('This project has no schedules yet.')).toBeInTheDocument();
      expect(screen.getByText('Try selecting another project or switch back to All Projects.')).toBeInTheDocument();
    });
  });

  it('should persist filter selection when navigating between months', async () => {
    const mockScheduleItems = [
      {
        id: 'item-1',
        job_id: 'job-1',
        name: 'Alpha Task',
        start_date: todayStr,
        end_date: todayStr,
        status: 'in-progress' as const,
        created_at: today.toISOString(),
        updated_at: today.toISOString(),
      },
    ];

    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue(mockScheduleItems);
    vi.mocked(scheduleItemUtils.scheduleItemUtils.getStatusColor).mockReturnValue('bg-blue-600');
    vi.mocked(scheduleItemUtils.scheduleItemUtils.getStatusLabel).mockReturnValue('In Progress');

    const { container } = render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Select a specific project filter
    const filterTrigger = screen.getByRole('combobox');
    fireEvent.click(filterTrigger);

    await waitFor(() => {
      const alphaOption = screen.getByText('Project Alpha');
      fireEvent.click(alphaOption);
    });

    // Navigate to next month
    const nextButton = container.querySelector('button svg[class*="lucide-chevron-right"]')?.closest('button');
    fireEvent.click(nextButton!);

    // Verify filter is still set to Project Alpha
    await waitFor(() => {
      // The select trigger should still show "Project Alpha" (not "All Projects")
      const selectTrigger = screen.getByRole('combobox');
      expect(selectTrigger).toHaveTextContent('Project Alpha');
    });
  });

  it('should refetch schedule items when filter changes', async () => {
    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Initial fetch
    expect(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).toHaveBeenCalledTimes(1);

    // Change filter
    const filterTrigger = screen.getByRole('combobox');
    fireEvent.click(filterTrigger);

    await waitFor(() => {
      const alphaOption = screen.getByText('Project Alpha');
      fireEvent.click(alphaOption);
    });

    // Should trigger another fetch with the new filter
    await waitFor(() => {
      expect(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).toHaveBeenCalledTimes(2);
    });
  });
});
