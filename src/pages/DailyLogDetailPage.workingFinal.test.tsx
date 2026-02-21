import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import DailyLogDetailPage from './DailyLogDetailPage';
import { useAuth } from '@/contexts/AuthContext';
import { supabaseUtils } from '@/lib/supabase-utils';
import { supabase } from '@/lib/supabase';

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/lib/supabase-utils');
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useParams: () => ({ logId: 'test-log-id' }),
    useNavigate: () => vi.fn(),
  };
});

vi.mock('@/components/ui/use-toast', () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

describe('DailyLogDetailPage - Working vs Final Workflow', () => {
  const mockProjectCoordinator = {
    id: 'pc-user-id',
    name: 'Test Coordinator',
    role: 'Project Coordinator',
  };

  const mockWorkingLog = {
    id: 'working-log-id',
    job_id: 'job-123',
    user_id: 'user-123',
    date: '2024-01-15',
    summary: 'Test summary',
    work_done: 'Completed framing work',
    work_pending: 'Need to finish electrical',
    issues: [{ type: 'Issue', description: 'Material delay', resolved: false }],
    status: 'pending',
    log_type: 'subcon_log',
    is_final: false,
    parent_log_id: null,
    viewed_by: [],
    created_at: '2024-01-15T10:00:00Z',
    updated_at: '2024-01-15T10:00:00Z',
    user: {
      name: 'Test User',
      role: 'Sub-Contractor',
    },
    job: {
      title: 'Test Project',
      client: 'Test Client',
    },
  };

  const mockFinalLog = {
    ...mockWorkingLog,
    id: 'final-log-id',
    is_final: true,
    parent_log_id: 'working-log-id',
    log_type: 'client_log',
    work_pending: null,
    issues: [],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock auth context
    vi.mocked(useAuth).mockReturnValue({
      user: mockProjectCoordinator,
      authReady: true,
      session: null,
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    // Mock supabase RPC for view tracking
    vi.mocked(supabase.rpc).mockResolvedValue({ data: null, error: null } as any);
  });

  it('should display "Working Version" badge for working logs', async () => {
    // Mock fetch daily log
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockWorkingLog as any);
    
    // Mock attachments query
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ data: [], error: null }),
      }),
    });
    vi.mocked(supabase.from).mockImplementation(mockFrom as any);

    // Mock comments
    vi.mocked(supabaseUtils.fetchLogComments).mockResolvedValue([]);

    render(
      <BrowserRouter>
        <DailyLogDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Working Version')).toBeInTheDocument();
    });
  });

  it('should display "Final Version" badge for final logs', async () => {
    // Mock fetch daily log
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockFinalLog as any);
    
    // Mock attachments query
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ data: [], error: null }),
      }),
    });
    vi.mocked(supabase.from).mockImplementation(mockFrom as any);

    // Mock comments
    vi.mocked(supabaseUtils.fetchLogComments).mockResolvedValue([]);

    render(
      <BrowserRouter>
        <DailyLogDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Final Version')).toBeInTheDocument();
    });
  });

  it('should show "Create Final Version" button for Project Coordinators on working logs', async () => {
    // Mock fetch daily log
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockWorkingLog as any);
    
    // Mock attachments query
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ data: [], error: null }),
      }),
    });
    vi.mocked(supabase.from).mockImplementation(mockFrom as any);

    // Mock comments
    vi.mocked(supabaseUtils.fetchLogComments).mockResolvedValue([]);

    render(
      <BrowserRouter>
        <DailyLogDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Create Final Version')).toBeInTheDocument();
    });
  });

  it('should NOT show "Create Final Version" button for final logs', async () => {
    // Mock fetch daily log
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockFinalLog as any);
    
    // Mock attachments query
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ data: [], error: null }),
      }),
    });
    vi.mocked(supabase.from).mockImplementation(mockFrom as any);

    // Mock comments
    vi.mocked(supabaseUtils.fetchLogComments).mockResolvedValue([]);

    render(
      <BrowserRouter>
        <DailyLogDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.queryByText('Create Final Version')).not.toBeInTheDocument();
    });
  });

  it('should NOT show "Create Final Version" button for non-Project Coordinators', async () => {
    // Mock as Main-Contractor
    vi.mocked(useAuth).mockReturnValue({
      user: { ...mockProjectCoordinator, role: 'Main-Contractor' },
      authReady: true,
      session: null,
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    // Mock fetch daily log
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockWorkingLog as any);
    
    // Mock attachments query
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ data: [], error: null }),
      }),
    });
    vi.mocked(supabase.from).mockImplementation(mockFrom as any);

    // Mock comments
    vi.mocked(supabaseUtils.fetchLogComments).mockResolvedValue([]);

    render(
      <BrowserRouter>
        <DailyLogDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.queryByText('Create Final Version')).not.toBeInTheDocument();
    });
  });

  it('should display link to Final version when it exists', async () => {
    // Mock fetch working log
    vi.mocked(supabaseUtils.fetchDailyLogById)
      .mockResolvedValueOnce(mockWorkingLog as any) // First call for main log
      .mockResolvedValueOnce(mockFinalLog as any); // Second call for related log
    
    // Mock query for final version
    const mockFrom = vi.fn().mockImplementation((table: string) => {
      if (table === 'daily_logs') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ 
                  data: { id: 'final-log-id' }, 
                  error: null 
                }),
              }),
            }),
          }),
        };
      }
      // For log_attachments
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      };
    });
    vi.mocked(supabase.from).mockImplementation(mockFrom as any);

    // Mock comments
    vi.mocked(supabaseUtils.fetchLogComments).mockResolvedValue([]);

    render(
      <BrowserRouter>
        <DailyLogDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Final Version Available')).toBeInTheDocument();
      expect(screen.getByText('View Final')).toBeInTheDocument();
    });
  });

  it('should display link to Working version from Final log', async () => {
    // Mock fetch final log
    vi.mocked(supabaseUtils.fetchDailyLogById)
      .mockResolvedValueOnce(mockFinalLog as any) // First call for main log
      .mockResolvedValueOnce(mockWorkingLog as any); // Second call for related log
    
    // Mock attachments query
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ data: [], error: null }),
      }),
    });
    vi.mocked(supabase.from).mockImplementation(mockFrom as any);

    // Mock comments
    vi.mocked(supabaseUtils.fetchLogComments).mockResolvedValue([]);

    render(
      <BrowserRouter>
        <DailyLogDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Working Version Available')).toBeInTheDocument();
      expect(screen.getByText('View Working')).toBeInTheDocument();
    });
  });
});
