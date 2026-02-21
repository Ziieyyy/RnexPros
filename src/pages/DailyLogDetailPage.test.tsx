import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import DailyLogDetailPage from './DailyLogDetailPage';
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
    fetchDailyLogById: vi.fn(),
    fetchLogComments: vi.fn(),
    createLogComment: vi.fn(),
  },
}));

// Mock toast
vi.mock('@/components/ui/use-toast', () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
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

const createMockLog = (logType: string, userId: string = 'user-1') => ({
  id: 'log-123',
  job_id: 'job-123',
  user_id: userId,
  date: '2024-01-15',
  start_time: '08:00',
  end_time: '17:00',
  workers_on_site: 10,
  weather_condition: 'Sunny',
  temperature: '25°C',
  humidity: '60%',
  summary: 'Test summary',
  work_done: 'Test work done',
  work_pending: 'Test work pending',
  safety_incident: false,
  safety_details: null,
  issues: [],
  status: 'pending',
  log_type: logType,
  created_at: '2024-01-15T10:00:00Z',
  updated_at: '2024-01-15T10:00:00Z',
  user: {
    name: 'Test User',
    role: 'Sub-Contractor',
  },
  job: {
    title: 'Test Job',
    client: 'Test Client',
  },
});

const renderWithRouter = (
  logId: string = 'log-123',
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
    <MemoryRouter initialEntries={[`/daily-logs/${logId}`]}>
      <Routes>
        <Route path="/daily-logs/:logId" element={<DailyLogDetailPage />} />
      </Routes>
    </MemoryRouter>
  );
};

describe('DailyLogDetailPage - Comment Permissions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockClear();

    // Default mock for attachments
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({
          data: [],
          error: null,
        }),
      }),
    } as any);

    // Default mock for comments
    vi.mocked(supabaseUtils.fetchLogComments).mockResolvedValue([]);
  });

  it('should allow Client to comment on Client_Logs', async () => {
    const mockLog = createMockLog('client_log');
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Client', 'client-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should see comment form
    const commentTextarea = screen.getByPlaceholderText('Add a comment...');
    expect(commentTextarea).toBeInTheDocument();
    expect(commentTextarea).not.toBeDisabled();
  });

  it('should NOT allow Client to comment on SubCon_Logs', async () => {
    const mockLog = createMockLog('subcon_log');
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Client', 'client-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should NOT see comment form
    const commentTextarea = screen.queryByPlaceholderText('Add a comment...');
    expect(commentTextarea).not.toBeInTheDocument();

    // Should see permission message
    expect(screen.getByText(/You don't have permission to comment/i)).toBeInTheDocument();
  });

  it('should allow Project Coordinator to comment on all logs', async () => {
    const mockLog = createMockLog('subcon_log');
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Project Coordinator', 'coordinator-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should see comment form
    const commentTextarea = screen.getByPlaceholderText('Add a comment...');
    expect(commentTextarea).toBeInTheDocument();
    expect(commentTextarea).not.toBeDisabled();
  });

  it('should allow Main-Contractor to comment on all logs', async () => {
    const mockLog = createMockLog('client_log');
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Main-Contractor', 'main-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should see comment form
    const commentTextarea = screen.getByPlaceholderText('Add a comment...');
    expect(commentTextarea).toBeInTheDocument();
    expect(commentTextarea).not.toBeDisabled();
  });

  it('should allow Sub-Contractor to comment on own SubCon_Logs', async () => {
    const mockLog = createMockLog('subcon_log', 'user-1');
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Sub-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should see comment form
    const commentTextarea = screen.getByPlaceholderText('Add a comment...');
    expect(commentTextarea).toBeInTheDocument();
    expect(commentTextarea).not.toBeDisabled();
  });

  it('should NOT allow Sub-Contractor to comment on other SubCon_Logs', async () => {
    const mockLog = createMockLog('subcon_log', 'user-2');
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Sub-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should NOT see comment form
    const commentTextarea = screen.queryByPlaceholderText('Add a comment...');
    expect(commentTextarea).not.toBeInTheDocument();

    // Should see permission message
    expect(screen.getByText(/You don't have permission to comment/i)).toBeInTheDocument();
  });

  it('should NOT allow Sub-Contractor to comment on Client_Logs', async () => {
    const mockLog = createMockLog('client_log');
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Sub-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should NOT see comment form
    const commentTextarea = screen.queryByPlaceholderText('Add a comment...');
    expect(commentTextarea).not.toBeInTheDocument();

    // Should see permission message
    expect(screen.getByText(/You don't have permission to comment/i)).toBeInTheDocument();
  });

  it('should submit comment successfully', async () => {
    const mockLog = createMockLog('client_log');
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    const mockComment = {
      id: 'comment-1',
      comment: 'Test comment',
      created_at: '2024-01-15T11:00:00Z',
      user: {
        name: 'Test User',
        role: 'Client',
      },
    };

    vi.mocked(supabaseUtils.createLogComment).mockResolvedValue(mockComment as any);

    renderWithRouter('log-123', 'Client', 'client-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Fill in comment
    const commentTextarea = screen.getByPlaceholderText('Add a comment...');
    fireEvent.change(commentTextarea, { target: { value: 'Test comment' } });

    // Submit comment
    const submitButton = screen.getByRole('button', { name: /Post Comment/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(supabaseUtils.createLogComment).toHaveBeenCalledWith({
        log_id: 'log-123',
        user_id: 'client-1',
        comment: 'Test comment',
      });
    });

    // Comment should appear in the list
    await waitFor(() => {
      expect(screen.getByText('Test comment')).toBeInTheDocument();
    });
  });

  it('should display existing comments', async () => {
    const mockLog = createMockLog('client_log');
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    const mockComments = [
      {
        id: 'comment-1',
        comment: 'First comment',
        created_at: '2024-01-15T11:00:00Z',
        user: {
          name: 'User 1',
          role: 'Client',
        },
      },
      {
        id: 'comment-2',
        comment: 'Second comment',
        created_at: '2024-01-15T12:00:00Z',
        user: {
          name: 'User 2',
          role: 'Project Coordinator',
        },
      },
    ];

    vi.mocked(supabaseUtils.fetchLogComments).mockResolvedValue(mockComments as any);

    renderWithRouter('log-123', 'Client', 'client-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should display both comments
    await waitFor(() => {
      expect(screen.getByText('First comment')).toBeInTheDocument();
      expect(screen.getByText('Second comment')).toBeInTheDocument();
      expect(screen.getByText('User 1')).toBeInTheDocument();
      expect(screen.getByText('User 2')).toBeInTheDocument();
    });
  });

  it('should show empty state when no comments exist', async () => {
    const mockLog = createMockLog('client_log');
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);
    vi.mocked(supabaseUtils.fetchLogComments).mockResolvedValue([]);

    renderWithRouter('log-123', 'Client', 'client-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should show empty state message
    await waitFor(() => {
      expect(screen.getByText(/No comments yet/i)).toBeInTheDocument();
    });
  });
});

describe('DailyLogDetailPage - Log Display', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockClear();

    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({
          data: [],
          error: null,
        }),
      }),
    } as any);

    vi.mocked(supabaseUtils.fetchLogComments).mockResolvedValue([]);
  });

  it('should display log details correctly', async () => {
    const mockLog = createMockLog('subcon_log');
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Main-Contractor', 'main-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should display log details
    expect(screen.getByText('Test summary')).toBeInTheDocument();
    expect(screen.getByText('Test work done')).toBeInTheDocument();
    expect(screen.getByText('Test work pending')).toBeInTheDocument();
    expect(screen.getByText('Sunny')).toBeInTheDocument();
    expect(screen.getByText('25°C')).toBeInTheDocument();
    expect(screen.getByText('60%')).toBeInTheDocument();
  });

  it('should display attachments when present', async () => {
    const mockLog = createMockLog('subcon_log');
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    const mockAttachments = [
      { id: 'att-1', file_url: 'https://example.com/photo1.jpg' },
      { id: 'att-2', file_url: 'https://example.com/photo2.jpg' },
    ];

    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({
          data: mockAttachments,
          error: null,
        }),
      }),
    } as any);

    renderWithRouter('log-123', 'Main-Contractor', 'main-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should display photos section
    await waitFor(() => {
      expect(screen.getByText(/Photos \(2\)/i)).toBeInTheDocument();
    });

    // Should display images
    const images = screen.getAllByAltText('Site photo');
    expect(images).toHaveLength(2);
  });

  it('should display issues when present', async () => {
    const mockLog = {
      ...createMockLog('subcon_log'),
      issues: [
        { type: 'Delay', description: 'Material delivery delayed', resolved: false },
        { type: 'Safety', description: 'Minor incident', resolved: true },
      ],
    };
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Main-Contractor', 'main-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should display issues
    await waitFor(() => {
      expect(screen.getByText('Material delivery delayed')).toBeInTheDocument();
      expect(screen.getByText('Minor incident')).toBeInTheDocument();
      expect(screen.getByText('Delay')).toBeInTheDocument();
      expect(screen.getByText('Safety')).toBeInTheDocument();
      expect(screen.getByText('Resolved')).toBeInTheDocument();
    });
  });

  it('should display safety incident when present', async () => {
    const mockLog = {
      ...createMockLog('subcon_log'),
      safety_incident: true,
      safety_details: 'Worker slipped on wet floor',
    };
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Main-Contractor', 'main-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should display safety incident
    await waitFor(() => {
      expect(screen.getByText('Safety Incident')).toBeInTheDocument();
      expect(screen.getByText('Worker slipped on wet floor')).toBeInTheDocument();
    });
  });

  it('should handle log fetch error', async () => {
    vi.mocked(supabaseUtils.fetchDailyLogById).mockRejectedValue(
      new Error('Log not found')
    );

    renderWithRouter('invalid-log', 'Main-Contractor', 'main-1');

    await waitFor(() => {
      expect(screen.getByText('Log not found')).toBeInTheDocument();
    });

    // Should show go back button
    const goBackButton = screen.getByRole('button', { name: /Go Back/i });
    expect(goBackButton).toBeInTheDocument();
  });
});
