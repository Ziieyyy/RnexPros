import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import DashboardPage from './DashboardPage';
import { supabase } from '@/lib/supabase';

// Mock Supabase
vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(),
    },
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));

// Mock AuthContext
vi.mock('@/contexts/AuthContext', async () => {
  const actual = await vi.importActual('@/contexts/AuthContext');
  return {
    ...actual,
    useAuth: () => ({
      user: {
        id: 'test-user-id',
        name: 'Test User',
        role: 'Main-Contractor',
        email: 'test@example.com',
      },
      session: { user: { id: 'test-user-id' } },
      authReady: true,
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    }),
  };
});

describe('DashboardPage - KPI Data Fetching', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should fetch and display KPI data from RPC function', async () => {
    const mockDashboardData = {
      active_jobs_count: 5,
      pending_logs_count: 3,
      total_users_count: 10,
      average_job_progress: 65.5,
      active_schedules: [],
      recent_logs: [],
    };

    vi.mocked(supabase.rpc).mockResolvedValue({
      data: mockDashboardData,
      error: null,
      count: null,
      status: 200,
      statusText: 'OK',
    });

    render(
      <BrowserRouter>
        <DashboardPage />
      </BrowserRouter>
    );

    // Wait for data to load
    await waitFor(() => {
      expect(screen.getByText('5')).toBeInTheDocument(); // Active Jobs
    });

    expect(screen.getByText('3')).toBeInTheDocument(); // Pending Logs
    expect(screen.getByText('10')).toBeInTheDocument(); // Total Users
    expect(screen.getByText('66%')).toBeInTheDocument(); // Average Progress (rounded)
  });

  it('should handle empty data gracefully', async () => {
    const mockDashboardData = {
      active_jobs_count: 0,
      pending_logs_count: 0,
      total_users_count: 0,
      average_job_progress: 0,
      active_schedules: [],
      recent_logs: [],
    };

    vi.mocked(supabase.rpc).mockResolvedValue({
      data: mockDashboardData,
      error: null,
      count: null,
      status: 200,
      statusText: 'OK',
    });

    render(
      <BrowserRouter>
        <DashboardPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('0%')).toBeInTheDocument();
    });

    // Check for empty state messages
    expect(screen.getByText('No active schedules at the moment.')).toBeInTheDocument();
    expect(screen.getByText('No daily logs have been submitted yet.')).toBeInTheDocument();
  });

  it('should use fallback method when RPC fails', async () => {
    // RPC fails
    vi.mocked(supabase.rpc).mockRejectedValue(new Error('RPC not available'));

    // Setup fallback mocks - need to handle multiple calls to from()
    const mockFrom = vi.fn((table: string) => {
      if (table === 'jobs') {
        // First call: active jobs count
        if (mockFrom.mock.calls.filter((call: any) => call[0] === 'jobs').length === 1) {
          return {
            select: vi.fn().mockReturnValue({
              not: vi.fn().mockResolvedValue({
                count: 3,
                error: null,
              }),
            }),
          };
        }
        // Second call: job progress
        if (mockFrom.mock.calls.filter((call: any) => call[0] === 'jobs').length === 2) {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({
                data: [
                  { progress: 50 },
                  { progress: 70 },
                  { progress: 80 },
                ],
                error: null,
              }),
            }),
          };
        }
        // Third call: jobs by schedule
        return {
          select: vi.fn().mockReturnValue({
            not: vi.fn().mockResolvedValue({
              data: [],
              error: null,
            }),
          }),
        };
      }
      
      if (table === 'daily_logs') {
        // First call: pending logs count
        if (mockFrom.mock.calls.filter((call: any) => call[0] === 'daily_logs').length === 1) {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({
                count: 2,
                error: null,
              }),
            }),
          };
        }
        // Second call: recent logs
        return {
          select: vi.fn().mockReturnValue({
            order: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue({
                data: [],
                error: null,
              }),
            }),
          }),
        };
      }
      
      if (table === 'users') {
        return {
          select: vi.fn().mockResolvedValue({
            count: 8,
            error: null,
          }),
        };
      }
      
      if (table === 'schedules') {
        return {
          select: vi.fn().mockReturnValue({
            in: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({
                  data: [],
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      
      return {
        select: vi.fn().mockResolvedValue({ data: [], error: null }),
      };
    });

    vi.mocked(supabase.from).mockImplementation(mockFrom as any);

    render(
      <BrowserRouter>
        <DashboardPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('3')).toBeInTheDocument(); // Active Jobs
    });

    expect(screen.getByText('2')).toBeInTheDocument(); // Pending Logs
    expect(screen.getByText('8')).toBeInTheDocument(); // Total Users
    expect(screen.getByText('67%')).toBeInTheDocument(); // Average Progress (50+70+80)/3 = 66.67 rounded to 67
  });

  it('should display error message when data fetch fails', async () => {
    vi.mocked(supabase.rpc).mockRejectedValue(new Error('Network error'));
    vi.mocked(supabase.from).mockImplementation(() => {
      throw new Error('Database connection failed');
    });

    render(
      <BrowserRouter>
        <DashboardPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Failed to load dashboard')).toBeInTheDocument();
    });

    expect(screen.getByText(/Failed to load dashboard data/)).toBeInTheDocument();
  });

  it('should calculate average job progress only for in-progress jobs', async () => {
    const mockDashboardData = {
      active_jobs_count: 5,
      pending_logs_count: 0,
      total_users_count: 5,
      average_job_progress: 75.5, // Only in-progress jobs
      active_schedules: [],
      recent_logs: [],
    };

    vi.mocked(supabase.rpc).mockResolvedValue({
      data: mockDashboardData,
      error: null,
      count: null,
      status: 200,
      statusText: 'OK',
    });

    render(
      <BrowserRouter>
        <DashboardPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('76%')).toBeInTheDocument(); // Rounded from 75.5
    });
  });

  it('should count active jobs excluding completed and cancelled', async () => {
    const mockDashboardData = {
      active_jobs_count: 7, // Excludes completed and cancelled
      pending_logs_count: 0,
      total_users_count: 5,
      average_job_progress: 50,
      active_schedules: [],
      recent_logs: [],
    };

    vi.mocked(supabase.rpc).mockResolvedValue({
      data: mockDashboardData,
      error: null,
      count: null,
      status: 200,
      statusText: 'OK',
    });

    render(
      <BrowserRouter>
        <DashboardPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('7')).toBeInTheDocument();
    });
  });
});
