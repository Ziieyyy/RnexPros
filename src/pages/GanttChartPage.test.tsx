import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GanttChartPage from './GanttChartPage';
import { useAuth } from '@/contexts/AuthContext';
import { ganttChartUtils } from '@/lib/supabase-gantt-charts';
import { supabase } from '@/lib/supabase';

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/lib/supabase-gantt-charts');
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

const mockUseAuth = useAuth as ReturnType<typeof vi.fn>;
const mockGanttChartUtils = ganttChartUtils as {
  fetchAllGanttCharts: ReturnType<typeof vi.fn>;
};
const mockSupabase = supabase as {
  from: ReturnType<typeof vi.fn>;
};

describe('GanttChartPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Default auth state
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', name: 'Test User', role: 'Main-Contractor' },
      authReady: true,
      session: {},
      logout: vi.fn(),
    });

    // Default supabase mock for jobs
    mockSupabase.from.mockReturnValue({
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
  });

  describe('Data Fetching', () => {
    it('should display loading state while fetching gantt charts', () => {
      mockGanttChartUtils.fetchAllGanttCharts.mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      // Should show skeleton loaders
      expect(screen.getByText('Gantt Charts')).toBeInTheDocument();
    });

    it('should display gantt charts when data is fetched successfully', async () => {
      const mockGanttCharts = [
        {
          id: 'gantt-1',
          job_id: 'job-1',
          name: 'Project Alpha Gantt',
          data: { tasks: [] },
          created_by: 'user-1',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          job: {
            id: 'job-1',
            title: 'Project Alpha',
            status: 'in-progress',
          },
        },
        {
          id: 'gantt-2',
          job_id: 'job-2',
          name: 'Project Beta Gantt',
          data: { tasks: [] },
          created_by: 'user-1',
          created_at: '2024-01-02T00:00:00Z',
          updated_at: '2024-01-02T00:00:00Z',
          job: {
            id: 'job-2',
            title: 'Project Beta',
            status: 'completed',
          },
        },
      ];

      mockGanttChartUtils.fetchAllGanttCharts.mockResolvedValue(mockGanttCharts);

      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
        expect(screen.getByText('Project Beta')).toBeInTheDocument();
      });
    });

    it('should display error message when fetch fails', async () => {
      mockGanttChartUtils.fetchAllGanttCharts.mockRejectedValue(
        new Error('Failed to fetch gantt charts')
      );

      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Error Loading Gantt Charts')).toBeInTheDocument();
        expect(screen.getByText('Failed to fetch gantt charts')).toBeInTheDocument();
      });
    });

    it('should allow retry when fetch fails', async () => {
      mockGanttChartUtils.fetchAllGanttCharts
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce([
          {
            id: 'gantt-1',
            job_id: 'job-1',
            name: 'Project Alpha Gantt',
            data: { tasks: [] },
            created_by: 'user-1',
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z',
            job: {
              id: 'job-1',
              title: 'Project Alpha',
              status: 'active',
            },
          },
        ]);

      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      // Wait for error to appear
      await waitFor(() => {
        expect(screen.getByText('Network error')).toBeInTheDocument();
      });

      // Click retry button
      const retryButton = screen.getByText('Retry');
      fireEvent.click(retryButton);

      // Should show data after retry
      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
      });
    });
  });

  describe('Empty State', () => {
    it('should display empty state when no gantt charts exist', async () => {
      mockGanttChartUtils.fetchAllGanttCharts.mockResolvedValue([]);

      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('No Gantt charts available')).toBeInTheDocument();
        expect(screen.getByText('Create a Gantt chart for a project to get started.')).toBeInTheDocument();
      });
    });

    it('should display appropriate empty state for non-Main-Contractor', async () => {
      mockUseAuth.mockReturnValue({
        user: { id: 'user-2', name: 'Test User', role: 'Client' },
        authReady: true,
        session: {},
        logout: vi.fn(),
      });

      mockGanttChartUtils.fetchAllGanttCharts.mockResolvedValue([]);

      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('No Gantt charts available')).toBeInTheDocument();
        expect(screen.getByText('No Gantt charts have been created yet.')).toBeInTheDocument();
      });
    });
  });

  describe('Search Functionality', () => {
    beforeEach(() => {
      const mockGanttCharts = [
        {
          id: 'gantt-1',
          job_id: 'job-1',
          name: 'Project Alpha Gantt',
          data: { tasks: [] },
          created_by: 'user-1',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          job: {
            id: 'job-1',
            title: 'Project Alpha',
            status: 'active',
          },
        },
        {
          id: 'gantt-2',
          job_id: 'job-2',
          name: 'Project Beta Gantt',
          data: { tasks: [] },
          created_by: 'user-1',
          created_at: '2024-01-02T00:00:00Z',
          updated_at: '2024-01-02T00:00:00Z',
          job: {
            id: 'job-2',
            title: 'Project Beta',
            status: 'completed',
          },
        },
        {
          id: 'gantt-3',
          job_id: 'job-3',
          name: 'Project Gamma Gantt',
          data: { tasks: [] },
          created_by: 'user-1',
          created_at: '2024-01-03T00:00:00Z',
          updated_at: '2024-01-03T00:00:00Z',
          job: {
            id: 'job-3',
            title: 'Project Gamma',
            status: 'pending',
          },
        },
      ];

      mockGanttChartUtils.fetchAllGanttCharts.mockResolvedValue(mockGanttCharts);
    });

    it('should filter projects based on search query', async () => {
      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      // Wait for data to load
      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
      });

      // Search for "Alpha"
      const searchInput = screen.getByPlaceholderText('Search projects...');
      fireEvent.change(searchInput, { target: { value: 'Alpha' } });

      // Should only show Project Alpha
      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
        expect(screen.queryByText('Project Beta')).not.toBeInTheDocument();
        expect(screen.queryByText('Project Gamma')).not.toBeInTheDocument();
      });
    });

    it('should be case-insensitive', async () => {
      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText('Search projects...');
      fireEvent.change(searchInput, { target: { value: 'beta' } });

      await waitFor(() => {
        expect(screen.getByText('Project Beta')).toBeInTheDocument();
        expect(screen.queryByText('Project Alpha')).not.toBeInTheDocument();
      });
    });

    it('should show empty state when search has no results', async () => {
      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText('Search projects...');
      fireEvent.change(searchInput, { target: { value: 'NonExistent' } });

      await waitFor(() => {
        expect(screen.getByText('No projects match your search')).toBeInTheDocument();
        expect(screen.getByText('Try a different keyword.')).toBeInTheDocument();
      });
    });

    it('should reset to page 1 when searching', async () => {
      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText('Search projects...');
      fireEvent.change(searchInput, { target: { value: 'Beta' } });

      // Should show "Showing 1 to 1 of 1 entries"
      await waitFor(() => {
        expect(screen.getByText(/Showing.*1.*to.*1.*of.*1.*entries/)).toBeInTheDocument();
      });
    });
  });

  describe('Navigation', () => {
    it('should display Gantt Chart button for each project', async () => {
      const mockGanttCharts = [
        {
          id: 'gantt-1',
          job_id: 'job-1',
          name: 'Project Alpha Gantt',
          data: { tasks: [] },
          created_by: 'user-1',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          job: {
            id: 'job-1',
            title: 'Project Alpha',
            status: 'active',
          },
        },
      ];

      mockGanttChartUtils.fetchAllGanttCharts.mockResolvedValue(mockGanttCharts);

      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
      });

      const ganttButton = screen.getByText('Gantt Chart');
      expect(ganttButton).toBeInTheDocument();
      expect(ganttButton).not.toBeDisabled();
    });
  });

  describe('Status Display', () => {
    it('should display correct status badges', async () => {
      const mockGanttCharts = [
        {
          id: 'gantt-1',
          job_id: 'job-1',
          name: 'Project Alpha Gantt',
          data: { tasks: [] },
          created_by: 'user-1',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          job: {
            id: 'job-1',
            title: 'Project Alpha',
            status: 'in-progress',
          },
        },
        {
          id: 'gantt-2',
          job_id: 'job-2',
          name: 'Project Beta Gantt',
          data: { tasks: [] },
          created_by: 'user-1',
          created_at: '2024-01-02T00:00:00Z',
          updated_at: '2024-01-02T00:00:00Z',
          job: {
            id: 'job-2',
            title: 'Project Beta',
            status: 'completed',
          },
        },
        {
          id: 'gantt-3',
          job_id: 'job-3',
          name: 'Project Gamma Gantt',
          data: { tasks: [] },
          created_by: 'user-1',
          created_at: '2024-01-03T00:00:00Z',
          updated_at: '2024-01-03T00:00:00Z',
          job: {
            id: 'job-3',
            title: 'Project Gamma',
            status: 'pending',
          },
        },
      ];

      mockGanttChartUtils.fetchAllGanttCharts.mockResolvedValue(mockGanttCharts);

      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('In Progress')).toBeInTheDocument();
        expect(screen.getByText('completed')).toBeInTheDocument();
        expect(screen.getByText('pending')).toBeInTheDocument();
      });
    });
  });

  describe('Pagination', () => {
    it('should paginate results correctly', async () => {
      const mockGanttCharts = Array.from({ length: 15 }, (_, i) => ({
        id: `gantt-${i + 1}`,
        job_id: `job-${i + 1}`,
        name: `Project ${i + 1} Gantt`,
        data: { tasks: [] },
        created_by: 'user-1',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
        job: {
          id: `job-${i + 1}`,
          title: `Project ${i + 1}`,
          status: 'active',
        },
      }));

      mockGanttChartUtils.fetchAllGanttCharts.mockResolvedValue(mockGanttCharts);

      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Project 1')).toBeInTheDocument();
      });

      // Should show "Showing 1 to 10 of 15 entries"
      expect(screen.getByText(/Showing.*1.*to.*10.*of.*15.*entries/)).toBeInTheDocument();
    });
  });

  describe('Role-Based Access Control', () => {
    it('should show "Create Gantt Chart" button for Main-Contractor', async () => {
      mockUseAuth.mockReturnValue({
        user: { id: 'user-1', name: 'Test User', role: 'Main-Contractor' },
        authReady: true,
        session: {},
        logout: vi.fn(),
      });

      mockGanttChartUtils.fetchAllGanttCharts.mockResolvedValue([]);

      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Create Gantt Chart')).toBeInTheDocument();
      });
    });

    it('should NOT show "Create Gantt Chart" button for Project Coordinator', async () => {
      mockUseAuth.mockReturnValue({
        user: { id: 'user-2', name: 'Test User', role: 'Project Coordinator' },
        authReady: true,
        session: {},
        logout: vi.fn(),
      });

      mockGanttChartUtils.fetchAllGanttCharts.mockResolvedValue([]);

      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('No Gantt charts available')).toBeInTheDocument();
      });

      expect(screen.queryByText('Create Gantt Chart')).not.toBeInTheDocument();
    });

    it('should NOT show "Create Gantt Chart" button for Sub-Contractor', async () => {
      mockUseAuth.mockReturnValue({
        user: { id: 'user-3', name: 'Test User', role: 'Sub-Contractor' },
        authReady: true,
        session: {},
        logout: vi.fn(),
      });

      mockGanttChartUtils.fetchAllGanttCharts.mockResolvedValue([]);

      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('No Gantt charts available')).toBeInTheDocument();
      });

      expect(screen.queryByText('Create Gantt Chart')).not.toBeInTheDocument();
    });

    it('should NOT show "Create Gantt Chart" button for Client', async () => {
      mockUseAuth.mockReturnValue({
        user: { id: 'user-4', name: 'Test User', role: 'Client' },
        authReady: true,
        session: {},
        logout: vi.fn(),
      });

      mockGanttChartUtils.fetchAllGanttCharts.mockResolvedValue([]);

      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('No Gantt charts available')).toBeInTheDocument();
      });

      expect(screen.queryByText('Create Gantt Chart')).not.toBeInTheDocument();
    });

    it('should allow Main-Contractor to view Gantt charts', async () => {
      mockUseAuth.mockReturnValue({
        user: { id: 'user-1', name: 'Test User', role: 'Main-Contractor' },
        authReady: true,
        session: {},
        logout: vi.fn(),
      });

      const mockGanttCharts = [
        {
          id: 'gantt-1',
          job_id: 'job-1',
          name: 'Project Alpha Gantt',
          data: { tasks: [] },
          created_by: 'user-1',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          job: {
            id: 'job-1',
            title: 'Project Alpha',
            status: 'active',
          },
        },
      ];

      mockGanttChartUtils.fetchAllGanttCharts.mockResolvedValue(mockGanttCharts);

      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
        expect(screen.getByText('Gantt Chart')).toBeInTheDocument();
      });
    });

    it('should allow non-Main-Contractor to view Gantt charts in read-only mode', async () => {
      mockUseAuth.mockReturnValue({
        user: { id: 'user-2', name: 'Test User', role: 'Client' },
        authReady: true,
        session: {},
        logout: vi.fn(),
      });

      const mockGanttCharts = [
        {
          id: 'gantt-1',
          job_id: 'job-1',
          name: 'Project Alpha Gantt',
          data: { tasks: [] },
          created_by: 'user-1',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          job: {
            id: 'job-1',
            title: 'Project Alpha',
            status: 'active',
          },
        },
      ];

      mockGanttChartUtils.fetchAllGanttCharts.mockResolvedValue(mockGanttCharts);

      render(
        <MemoryRouter>
          <GanttChartPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
        expect(screen.getByText('Gantt Chart')).toBeInTheDocument();
      });

      // Should not show create button
      expect(screen.queryByText('Create Gantt Chart')).not.toBeInTheDocument();
    });
  });
});
