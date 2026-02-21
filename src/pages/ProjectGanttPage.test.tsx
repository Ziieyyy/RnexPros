import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ProjectGanttPage from './ProjectGanttPage';
import { ganttChartUtils } from '@/lib/supabase-gantt-charts';
import { supabase } from '@/lib/supabase';

// Mock dependencies
vi.mock('@/lib/supabase-gantt-charts');
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

const mockGanttChartUtils = ganttChartUtils as {
  fetchGanttChartsForJob: ReturnType<typeof vi.fn>;
};

const mockSupabase = supabase as {
  from: ReturnType<typeof vi.fn>;
};

describe('ProjectGanttPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const renderWithRouter = (projectId: string) => {
    return render(
      <MemoryRouter initialEntries={[`/gantt/project/${projectId}`]}>
        <Routes>
          <Route path="/gantt/project/:projectId" element={<ProjectGanttPage />} />
        </Routes>
      </MemoryRouter>
    );
  };

  describe('Data Fetching', () => {
    it('should display loading state while fetching data', () => {
      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockReturnValue(new Promise(() => {})), // Never resolves
          }),
          order: vi.fn().mockReturnValue(new Promise(() => {})), // Never resolves
        }),
      });

      mockGanttChartUtils.fetchGanttChartsForJob.mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      renderWithRouter('job-1');

      expect(screen.getByText('Loading timeline...')).toBeInTheDocument();
    });

    it('should fetch and display job details and gantt chart', async () => {
      const mockJob = {
        id: 'job-1',
        title: 'Project Alpha',
        status: 'in-progress',
      };

      const mockGanttChart = {
        id: 'gantt-1',
        job_id: 'job-1',
        name: 'Project Alpha Gantt',
        data: {
          tasks: [
            {
              id: 'task-1',
              name: 'Design Phase',
              start_date: '2024-01-01',
              end_date: '2024-01-15',
              progress: 100,
              dependencies: [],
            },
            {
              id: 'task-2',
              name: 'Development Phase',
              start_date: '2024-01-16',
              end_date: '2024-02-15',
              progress: 50,
              dependencies: ['task-1'],
            },
          ],
        },
        created_by: 'user-1',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      };

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockJob, error: null }),
          }),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      });

      mockGanttChartUtils.fetchGanttChartsForJob.mockResolvedValue([mockGanttChart]);

      renderWithRouter('job-1');

      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
        expect(screen.getAllByText('Design Phase')[0]).toBeInTheDocument();
        expect(screen.getAllByText('Development Phase')[0]).toBeInTheDocument();
      });
    });

    it('should display error message when job fetch fails', async () => {
      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: null,
              error: { message: 'Job not found' },
            }),
          }),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      });

      renderWithRouter('invalid-job');

      await waitFor(() => {
        expect(screen.getByText('Error Loading Gantt Chart')).toBeInTheDocument();
        expect(screen.getByText('Job not found')).toBeInTheDocument();
      });
    });

    it('should display error message when gantt chart fetch fails', async () => {
      const mockJob = {
        id: 'job-1',
        title: 'Project Alpha',
        status: 'in-progress',
      };

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockJob, error: null }),
          }),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      });

      mockGanttChartUtils.fetchGanttChartsForJob.mockRejectedValue(
        new Error('Failed to fetch gantt charts')
      );

      renderWithRouter('job-1');

      await waitFor(() => {
        expect(screen.getByText('Error Loading Gantt Chart')).toBeInTheDocument();
        expect(screen.getByText('Failed to fetch gantt charts')).toBeInTheDocument();
      });
    });
  });

  describe('Empty State', () => {
    it('should display empty state when no tasks exist', async () => {
      const mockJob = {
        id: 'job-1',
        title: 'Project Alpha',
        status: 'in-progress',
      };

      const mockGanttChart = {
        id: 'gantt-1',
        job_id: 'job-1',
        name: 'Project Alpha Gantt',
        data: {
          tasks: [],
        },
        created_by: 'user-1',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      };

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockJob, error: null }),
          }),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      });

      mockGanttChartUtils.fetchGanttChartsForJob.mockResolvedValue([mockGanttChart]);

      renderWithRouter('job-1');

      await waitFor(() => {
        expect(screen.getByText('No tasks found for this project.')).toBeInTheDocument();
        expect(screen.getByText('Create tasks to visualize the project timeline.')).toBeInTheDocument();
      });
    });

    it('should display empty state when no gantt chart exists', async () => {
      const mockJob = {
        id: 'job-1',
        title: 'Project Alpha',
        status: 'in-progress',
      };

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockJob, error: null }),
          }),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      });

      mockGanttChartUtils.fetchGanttChartsForJob.mockResolvedValue([]);

      renderWithRouter('job-1');

      await waitFor(() => {
        expect(screen.getByText('No tasks found for this project.')).toBeInTheDocument();
      });
    });
  });

  describe('Task Display', () => {
    it('should display task names, dates, and progress', async () => {
      const mockJob = {
        id: 'job-1',
        title: 'Project Alpha',
        status: 'in-progress',
      };

      const mockGanttChart = {
        id: 'gantt-1',
        job_id: 'job-1',
        name: 'Project Alpha Gantt',
        data: {
          tasks: [
            {
              id: 'task-1',
              name: 'Design Phase',
              start_date: '2024-01-01',
              end_date: '2024-01-15',
              progress: 75,
              dependencies: [],
            },
          ],
        },
        created_by: 'user-1',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      };

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockJob, error: null }),
          }),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      });

      mockGanttChartUtils.fetchGanttChartsForJob.mockResolvedValue([mockGanttChart]);

      renderWithRouter('job-1');

      await waitFor(() => {
        expect(screen.getAllByText('Design Phase')[0]).toBeInTheDocument();
        expect(screen.getByText('75%')).toBeInTheDocument();
        // Dates appear multiple times (task details + timeline axis), just verify they exist
        expect(screen.getAllByText('01/01/2024').length).toBeGreaterThan(0);
        expect(screen.getAllByText('15/01/2024').length).toBeGreaterThan(0);
      });
    });

    it('should display multiple tasks', async () => {
      const mockJob = {
        id: 'job-1',
        title: 'Project Alpha',
        status: 'in-progress',
      };

      const mockGanttChart = {
        id: 'gantt-1',
        job_id: 'job-1',
        name: 'Project Alpha Gantt',
        data: {
          tasks: [
            {
              id: 'task-1',
              name: 'Design Phase',
              start_date: '2024-01-01',
              end_date: '2024-01-15',
              progress: 100,
              dependencies: [],
            },
            {
              id: 'task-2',
              name: 'Development Phase',
              start_date: '2024-01-16',
              end_date: '2024-02-15',
              progress: 50,
              dependencies: ['task-1'],
            },
            {
              id: 'task-3',
              name: 'Testing Phase',
              start_date: '2024-02-16',
              end_date: '2024-03-01',
              progress: 0,
              dependencies: ['task-2'],
            },
          ],
        },
        created_by: 'user-1',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      };

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockJob, error: null }),
          }),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      });

      mockGanttChartUtils.fetchGanttChartsForJob.mockResolvedValue([mockGanttChart]);

      renderWithRouter('job-1');

      await waitFor(() => {
        expect(screen.getAllByText('Design Phase')[0]).toBeInTheDocument();
        expect(screen.getAllByText('Development Phase')[0]).toBeInTheDocument();
        expect(screen.getAllByText('Testing Phase')[0]).toBeInTheDocument();
      });
    });
  });

  describe('Progress Visualization', () => {
    it('should display different colors based on progress', async () => {
      const mockJob = {
        id: 'job-1',
        title: 'Project Alpha',
        status: 'in-progress',
      };

      const mockGanttChart = {
        id: 'gantt-1',
        job_id: 'job-1',
        name: 'Project Alpha Gantt',
        data: {
          tasks: [
            {
              id: 'task-1',
              name: 'Completed Task',
              start_date: '2024-01-01',
              end_date: '2024-01-15',
              progress: 100,
              dependencies: [],
            },
            {
              id: 'task-2',
              name: 'In Progress Task',
              start_date: '2024-01-16',
              end_date: '2024-02-15',
              progress: 50,
              dependencies: [],
            },
            {
              id: 'task-3',
              name: 'Not Started Task',
              start_date: '2024-02-16',
              end_date: '2024-03-01',
              progress: 0,
              dependencies: [],
            },
          ],
        },
        created_by: 'user-1',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      };

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockJob, error: null }),
          }),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      });

      mockGanttChartUtils.fetchGanttChartsForJob.mockResolvedValue([mockGanttChart]);

      renderWithRouter('job-1');

      await waitFor(() => {
        expect(screen.getAllByText('Completed Task')[0]).toBeInTheDocument();
        expect(screen.getAllByText('In Progress Task')[0]).toBeInTheDocument();
        expect(screen.getAllByText('Not Started Task')[0]).toBeInTheDocument();
      });

      // Verify legend is displayed
      expect(screen.getByText('Not Started (0%)')).toBeInTheDocument();
      expect(screen.getByText('In Progress (1-49%)')).toBeInTheDocument();
      expect(screen.getByText('In Progress (50-99%)')).toBeInTheDocument();
      expect(screen.getByText('Completed (100%)')).toBeInTheDocument();
    });
  });

  describe('Navigation', () => {
    it('should have a back button', async () => {
      const mockJob = {
        id: 'job-1',
        title: 'Project Alpha',
        status: 'in-progress',
      };

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockJob, error: null }),
          }),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      });

      mockGanttChartUtils.fetchGanttChartsForJob.mockResolvedValue([]);

      renderWithRouter('job-1');

      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
      });

      const backButton = screen.getByRole('button', { name: '' });
      expect(backButton).toBeInTheDocument();
    });
  });

  describe('Error Handling', () => {
    it('should display retry button on error', async () => {
      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: null,
              error: { message: 'Network error' },
            }),
          }),
        }),
      });

      renderWithRouter('job-1');

      await waitFor(() => {
        expect(screen.getByText('Error Loading Gantt Chart')).toBeInTheDocument();
        expect(screen.getByText('Network error')).toBeInTheDocument();
      });

      const retryButton = screen.getByText('Retry');
      expect(retryButton).toBeInTheDocument();
    });
  });

  describe('Timeline Axis', () => {
    it('should display timeline axis with start and end dates', async () => {
      const mockJob = {
        id: 'job-1',
        title: 'Project Alpha',
        status: 'in-progress',
      };

      const mockGanttChart = {
        id: 'gantt-1',
        job_id: 'job-1',
        name: 'Project Alpha Gantt',
        data: {
          tasks: [
            {
              id: 'task-1',
              name: 'Task 1',
              start_date: '2024-01-01',
              end_date: '2024-01-15',
              progress: 50,
              dependencies: [],
            },
            {
              id: 'task-2',
              name: 'Task 2',
              start_date: '2024-01-16',
              end_date: '2024-03-31',
              progress: 25,
              dependencies: [],
            },
          ],
        },
        created_by: 'user-1',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      };

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockJob, error: null }),
          }),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      });

      mockGanttChartUtils.fetchGanttChartsForJob.mockResolvedValue([mockGanttChart]);

      renderWithRouter('job-1');

      await waitFor(() => {
        expect(screen.getAllByText('Task 1')[0]).toBeInTheDocument();
      });

      // Timeline axis should show the earliest and latest dates
      expect(screen.getAllByText('01/01/2024').length).toBeGreaterThan(0);
      expect(screen.getAllByText('31/03/2024').length).toBeGreaterThan(0);
    });
  });

  describe('Role-Based Access Control for Edit', () => {
    it('should show "Edit Chart" button for Main-Contractor when gantt chart exists', async () => {
      const mockJob = {
        id: 'job-1',
        title: 'Project Alpha',
        status: 'in-progress',
      };

      const mockGanttChart = {
        id: 'gantt-1',
        job_id: 'job-1',
        name: 'Project Alpha Gantt',
        data: {
          tasks: [
            {
              id: 'task-1',
              name: 'Design Phase',
              start_date: '2024-01-01',
              end_date: '2024-01-15',
              progress: 100,
              dependencies: [],
            },
          ],
        },
        created_by: 'user-1',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      };

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockJob, error: null }),
          }),
          order: vi.fn().mockResolvedValue({
            data: [{ id: 'job-1', title: 'Project Alpha' }],
            error: null,
          }),
        }),
      });

      mockGanttChartUtils.fetchGanttChartsForJob.mockResolvedValue([mockGanttChart]);

      // Mock useAuth to return Main-Contractor
      vi.mock('@/contexts/AuthContext', () => ({
        useAuth: () => ({
          user: { id: 'user-1', name: 'Test User', role: 'Main-Contractor' },
          authReady: true,
          session: {},
          logout: vi.fn(),
        }),
      }));

      renderWithRouter('job-1');

      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
        expect(screen.getByText('Edit Chart')).toBeInTheDocument();
      });
    });

    it('should NOT show "Edit Chart" button for Project Coordinator', async () => {
      const mockJob = {
        id: 'job-1',
        title: 'Project Alpha',
        status: 'in-progress',
      };

      const mockGanttChart = {
        id: 'gantt-1',
        job_id: 'job-1',
        name: 'Project Alpha Gantt',
        data: {
          tasks: [
            {
              id: 'task-1',
              name: 'Design Phase',
              start_date: '2024-01-01',
              end_date: '2024-01-15',
              progress: 100,
              dependencies: [],
            },
          ],
        },
        created_by: 'user-1',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      };

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockJob, error: null }),
          }),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      });

      mockGanttChartUtils.fetchGanttChartsForJob.mockResolvedValue([mockGanttChart]);

      // Mock useAuth to return Project Coordinator
      vi.mock('@/contexts/AuthContext', () => ({
        useAuth: () => ({
          user: { id: 'user-2', name: 'Test User', role: 'Project Coordinator' },
          authReady: true,
          session: {},
          logout: vi.fn(),
        }),
      }));

      renderWithRouter('job-1');

      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
        expect(screen.getAllByText('Design Phase')[0]).toBeInTheDocument();
      });

      expect(screen.queryByText('Edit Chart')).not.toBeInTheDocument();
    });

    it('should NOT show "Edit Chart" button for Sub-Contractor', async () => {
      const mockJob = {
        id: 'job-1',
        title: 'Project Alpha',
        status: 'in-progress',
      };

      const mockGanttChart = {
        id: 'gantt-1',
        job_id: 'job-1',
        name: 'Project Alpha Gantt',
        data: {
          tasks: [
            {
              id: 'task-1',
              name: 'Design Phase',
              start_date: '2024-01-01',
              end_date: '2024-01-15',
              progress: 100,
              dependencies: [],
            },
          ],
        },
        created_by: 'user-1',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      };

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockJob, error: null }),
          }),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      });

      mockGanttChartUtils.fetchGanttChartsForJob.mockResolvedValue([mockGanttChart]);

      // Mock useAuth to return Sub-Contractor
      vi.mock('@/contexts/AuthContext', () => ({
        useAuth: () => ({
          user: { id: 'user-3', name: 'Test User', role: 'Sub-Contractor' },
          authReady: true,
          session: {},
          logout: vi.fn(),
        }),
      }));

      renderWithRouter('job-1');

      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
        expect(screen.getAllByText('Design Phase')[0]).toBeInTheDocument();
      });

      expect(screen.queryByText('Edit Chart')).not.toBeInTheDocument();
    });

    it('should NOT show "Edit Chart" button for Client', async () => {
      const mockJob = {
        id: 'job-1',
        title: 'Project Alpha',
        status: 'in-progress',
      };

      const mockGanttChart = {
        id: 'gantt-1',
        job_id: 'job-1',
        name: 'Project Alpha Gantt',
        data: {
          tasks: [
            {
              id: 'task-1',
              name: 'Design Phase',
              start_date: '2024-01-01',
              end_date: '2024-01-15',
              progress: 100,
              dependencies: [],
            },
          ],
        },
        created_by: 'user-1',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      };

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockJob, error: null }),
          }),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      });

      mockGanttChartUtils.fetchGanttChartsForJob.mockResolvedValue([mockGanttChart]);

      // Mock useAuth to return Client
      vi.mock('@/contexts/AuthContext', () => ({
        useAuth: () => ({
          user: { id: 'user-4', name: 'Test User', role: 'Client' },
          authReady: true,
          session: {},
          logout: vi.fn(),
        }),
      }));

      renderWithRouter('job-1');

      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
        expect(screen.getAllByText('Design Phase')[0]).toBeInTheDocument();
      });

      expect(screen.queryByText('Edit Chart')).not.toBeInTheDocument();
    });

    it('should NOT show "Edit Chart" button when no gantt chart exists', async () => {
      const mockJob = {
        id: 'job-1',
        title: 'Project Alpha',
        status: 'in-progress',
      };

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockJob, error: null }),
          }),
          order: vi.fn().mockResolvedValue({
            data: [{ id: 'job-1', title: 'Project Alpha' }],
            error: null,
          }),
        }),
      });

      mockGanttChartUtils.fetchGanttChartsForJob.mockResolvedValue([]);

      // Mock useAuth to return Main-Contractor
      vi.mock('@/contexts/AuthContext', () => ({
        useAuth: () => ({
          user: { id: 'user-1', name: 'Test User', role: 'Main-Contractor' },
          authReady: true,
          session: {},
          logout: vi.fn(),
        }),
      }));

      renderWithRouter('job-1');

      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
        expect(screen.getByText('No tasks found for this project.')).toBeInTheDocument();
      });

      expect(screen.queryByText('Edit Chart')).not.toBeInTheDocument();
    });
  });
});

