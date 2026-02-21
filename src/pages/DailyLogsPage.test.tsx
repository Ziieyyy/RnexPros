import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DailyLogsPage from './DailyLogsPage';
import { supabase } from '@/lib/supabase';
import { supabaseUtils } from '@/lib/supabase-utils';

// Mock Supabase
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

// Mock supabase-utils
vi.mock('@/lib/supabase-utils', () => ({
  supabaseUtils: {
    fetchDailyLogsByJob: vi.fn(),
  },
}));

// Mock AuthContext
const mockUseAuth = vi.fn();
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const renderWithRouter = (
  jobId: string = 'job-123',
  role: string = 'Sub-Contractor',
  userId: string = 'user-1'
) => {
  mockUseAuth.mockReturnValue({
    user: {
      id: userId,
      name: 'Test User',
      role: role as any,
      email: 'test@example.com',
    },
    session: { access_token: 'token' } as any,
    authReady: true,
    logout: vi.fn(),
    retryProfileFetch: vi.fn(),
  });

  return render(
    <MemoryRouter initialEntries={[`/daily-logs?job=${jobId}`]}>
      <DailyLogsPage />
    </MemoryRouter>
  );
};

describe('DailyLogsPage - Role-Based Log Filtering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockClear();

    // Default mock for job fetch
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: {
              id: 'job-123',
              title: 'Test Job',
              client: 'Test Client',
              location: 'Test Location',
              status: 'in-progress',
              progress: 50,
              start_date: '2024-01-01',
              end_date: '2024-12-31',
            },
            error: null,
          }),
        }),
        in: vi.fn().mockResolvedValue({
          data: [],
          error: null,
        }),
      }),
    } as any);
  });

  it('should show only own SubCon_Logs for Sub-Contractor', async () => {
    const mockLogs = [
      {
        id: 'log-1',
        job_id: 'job-123',
        user_id: 'user-1',
        log_type: 'subcon_log',
        date: '2024-01-15',
        work_done: 'My work',
        status: 'pending',
        user: { name: 'Test User', role: 'Sub-Contractor' },
      },
      {
        id: 'log-2',
        job_id: 'job-123',
        user_id: 'user-2',
        log_type: 'subcon_log',
        date: '2024-01-16',
        work_done: 'Other user work',
        status: 'pending',
        user: { name: 'Other User', role: 'Sub-Contractor' },
      },
      {
        id: 'log-3',
        job_id: 'job-123',
        user_id: 'user-3',
        log_type: 'client_log',
        date: '2024-01-17',
        summary: 'Client update',
        status: 'pending',
        user: { name: 'Coordinator', role: 'Project Coordinator' },
      },
    ];

    vi.mocked(supabaseUtils.fetchDailyLogsByJob).mockResolvedValue(mockLogs as any);

    renderWithRouter('job-123', 'Sub-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should see own log
    await waitFor(() => {
      expect(screen.getByText('My work')).toBeInTheDocument();
    });

    // Should NOT see other Sub-Contractor's log
    expect(screen.queryByText('Other user work')).not.toBeInTheDocument();

    // Should NOT see Client log
    expect(screen.queryByText('Client update')).not.toBeInTheDocument();
  });

  it('should show all SubCon_Logs and Client_Logs for Project Coordinator', async () => {
    const mockLogs = [
      {
        id: 'log-1',
        job_id: 'job-123',
        user_id: 'user-1',
        log_type: 'subcon_log',
        date: '2024-01-15',
        work_done: 'SubCon work 1',
        status: 'pending',
        user: { name: 'SubCon 1', role: 'Sub-Contractor' },
      },
      {
        id: 'log-2',
        job_id: 'job-123',
        user_id: 'user-2',
        log_type: 'subcon_log',
        date: '2024-01-16',
        work_done: 'SubCon work 2',
        status: 'pending',
        user: { name: 'SubCon 2', role: 'Sub-Contractor' },
      },
      {
        id: 'log-3',
        job_id: 'job-123',
        user_id: 'user-3',
        log_type: 'client_log',
        date: '2024-01-17',
        summary: 'Client update',
        status: 'pending',
        user: { name: 'Coordinator', role: 'Project Coordinator' },
      },
    ];

    vi.mocked(supabaseUtils.fetchDailyLogsByJob).mockResolvedValue(mockLogs as any);

    renderWithRouter('job-123', 'Project Coordinator', 'coordinator-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should see all SubCon logs
    await waitFor(() => {
      expect(screen.getByText('SubCon work 1')).toBeInTheDocument();
      expect(screen.getByText('SubCon work 2')).toBeInTheDocument();
    });

    // Should see Client log
    expect(screen.getByText('Client update')).toBeInTheDocument();
  });

  it('should show all logs for Main-Contractor', async () => {
    const mockLogs = [
      {
        id: 'log-1',
        job_id: 'job-123',
        user_id: 'user-1',
        log_type: 'subcon_log',
        date: '2024-01-15',
        work_done: 'SubCon work',
        status: 'pending',
        user: { name: 'SubCon', role: 'Sub-Contractor' },
      },
      {
        id: 'log-2',
        job_id: 'job-123',
        user_id: 'user-2',
        log_type: 'client_log',
        date: '2024-01-16',
        summary: 'Client update',
        status: 'pending',
        user: { name: 'Coordinator', role: 'Project Coordinator' },
      },
      {
        id: 'log-3',
        job_id: 'job-123',
        user_id: 'user-3',
        log_type: 'general',
        date: '2024-01-17',
        summary: 'General log',
        status: 'pending',
        user: { name: 'Admin', role: 'Main-Contractor' },
      },
    ];

    vi.mocked(supabaseUtils.fetchDailyLogsByJob).mockResolvedValue(mockLogs as any);

    renderWithRouter('job-123', 'Main-Contractor', 'main-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should see all logs
    await waitFor(() => {
      expect(screen.getByText('SubCon work')).toBeInTheDocument();
      expect(screen.getByText('Client update')).toBeInTheDocument();
      expect(screen.getByText('General log')).toBeInTheDocument();
    });
  });

  it('should show only Client_Logs for Client', async () => {
    const mockLogs = [
      {
        id: 'log-1',
        job_id: 'job-123',
        user_id: 'user-1',
        log_type: 'subcon_log',
        date: '2024-01-15',
        work_done: 'SubCon work',
        status: 'pending',
        user: { name: 'SubCon', role: 'Sub-Contractor' },
      },
      {
        id: 'log-2',
        job_id: 'job-123',
        user_id: 'user-2',
        log_type: 'client_log',
        date: '2024-01-16',
        summary: 'Client update 1',
        status: 'pending',
        user: { name: 'Coordinator', role: 'Project Coordinator' },
      },
      {
        id: 'log-3',
        job_id: 'job-123',
        user_id: 'user-3',
        log_type: 'client_log',
        date: '2024-01-17',
        summary: 'Client update 2',
        status: 'pending',
        user: { name: 'Coordinator', role: 'Project Coordinator' },
      },
    ];

    vi.mocked(supabaseUtils.fetchDailyLogsByJob).mockResolvedValue(mockLogs as any);

    renderWithRouter('job-123', 'Client', 'client-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should see Client logs
    await waitFor(() => {
      expect(screen.getByText('Client update 1')).toBeInTheDocument();
      expect(screen.getByText('Client update 2')).toBeInTheDocument();
    });

    // Should NOT see SubCon log
    expect(screen.queryByText('SubCon work')).not.toBeInTheDocument();
  });

  it('should display empty state when no logs match role filter', async () => {
    const mockLogs = [
      {
        id: 'log-1',
        job_id: 'job-123',
        user_id: 'user-2',
        log_type: 'subcon_log',
        date: '2024-01-15',
        work_done: 'Other user work',
        status: 'pending',
        user: { name: 'Other User', role: 'Sub-Contractor' },
      },
    ];

    vi.mocked(supabaseUtils.fetchDailyLogsByJob).mockResolvedValue(mockLogs as any);

    renderWithRouter('job-123', 'Sub-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should show empty state
    await waitFor(() => {
      expect(screen.getByText(/No daily logs have been submitted/i)).toBeInTheDocument();
    });
  });

  it('should show Add Daily Log button for Sub-Contractor', async () => {
    vi.mocked(supabaseUtils.fetchDailyLogsByJob).mockResolvedValue([]);

    renderWithRouter('job-123', 'Sub-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should see Add Daily Log button
    const addButton = screen.getByRole('button', { name: /Add Daily Log/i });
    expect(addButton).toBeInTheDocument();
  });

  it('should show Add Daily Log button for Project Coordinator', async () => {
    vi.mocked(supabaseUtils.fetchDailyLogsByJob).mockResolvedValue([]);

    renderWithRouter('job-123', 'Project Coordinator', 'coordinator-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should see Add Daily Log button
    const addButton = screen.getByRole('button', { name: /Add Daily Log/i });
    expect(addButton).toBeInTheDocument();
  });

  it('should NOT show Add Daily Log button for Main-Contractor', async () => {
    vi.mocked(supabaseUtils.fetchDailyLogsByJob).mockResolvedValue([]);

    renderWithRouter('job-123', 'Main-Contractor', 'main-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should NOT see Add Daily Log button
    const addButton = screen.queryByRole('button', { name: /Add Daily Log/i });
    expect(addButton).not.toBeInTheDocument();
  });

  it('should NOT show Add Daily Log button for Client', async () => {
    vi.mocked(supabaseUtils.fetchDailyLogsByJob).mockResolvedValue([]);

    renderWithRouter('job-123', 'Client', 'client-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should NOT see Add Daily Log button
    const addButton = screen.queryByRole('button', { name: /Add Daily Log/i });
    expect(addButton).not.toBeInTheDocument();
  });
});

describe('DailyLogsPage - Error Handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockClear();
  });

  it('should handle job fetch failure gracefully', async () => {
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: null,
            error: { message: 'Job not found', code: 'PGRST116' },
          }),
        }),
      }),
    } as any);

    renderWithRouter('invalid-job', 'Sub-Contractor', 'user-1');

    // Should show error message instead of redirecting
    await waitFor(() => {
      expect(screen.getByText('Invalid Job Context')).toBeInTheDocument();
      expect(screen.getByText(/Job not found/i)).toBeInTheDocument();
    });

    // Should show button to select different job
    const selectButton = screen.getByRole('button', { name: /Select a Different Job/i });
    expect(selectButton).toBeInTheDocument();
  });

  it('should display error message when logs fetch fails', async () => {
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: {
              id: 'job-123',
              title: 'Test Job',
              client: 'Test Client',
              location: 'Test Location',
              status: 'in-progress',
              progress: 50,
            },
            error: null,
          }),
        }),
      }),
    } as any);

    vi.mocked(supabaseUtils.fetchDailyLogsByJob).mockRejectedValue(
      new Error('Network error')
    );

    renderWithRouter('job-123', 'Sub-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should show error message
    await waitFor(() => {
      expect(screen.getByText(/Unable to load daily logs/i)).toBeInTheDocument();
    });
  });
});
