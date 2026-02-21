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
    rpc: vi.fn(),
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

const createMockLog = (overrides: any = {}) => ({
  id: 'log-123',
  job_id: 'job-123',
  user_id: 'user-1',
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
  log_type: 'subcon_log',
  scope: null,
  other_scope: null,
  viewed_by: null,
  is_final: false,
  parent_log_id: null,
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
  ...overrides,
});

const renderWithRouter = (
  logId: string = 'log-123',
  role: string = 'Main-Contractor',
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

describe('DailyLogDetailPage - Enhanced Features: View Tracking', () => {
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
        in: vi.fn().mockResolvedValue({
          data: [],
          error: null,
        }),
      }),
    } as any);

    // Default mock for comments
    vi.mocked(supabaseUtils.fetchLogComments).mockResolvedValue([]);
    
    // Default mock for add_log_viewer RPC
    vi.mocked(supabase.rpc).mockResolvedValue({
      data: null,
      error: null,
    });
  });

  it('should track user view when log is loaded', async () => {
    const mockLog = createMockLog();
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Main-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should call add_log_viewer RPC to track view
    expect(supabase.rpc).toHaveBeenCalledWith('add_log_viewer', {
      log_id: 'log-123',
      viewer_id: 'user-1',
    });
  });

  it('should display list of users who viewed the log', async () => {
    const mockLog = createMockLog({
      viewed_by: ['user-1', 'user-2', 'user-3'],
    });
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    const mockViewers = [
      { id: 'user-1', name: 'John Doe', role: 'Main-Contractor' },
      { id: 'user-2', name: 'Jane Smith', role: 'Project Coordinator' },
      { id: 'user-3', name: 'Bob Johnson', role: 'Sub-Contractor' },
    ];

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'users') {
        return {
          select: vi.fn().mockReturnValue({
            in: vi.fn().mockResolvedValue({
              data: mockViewers,
              error: null,
            }),
          }),
        } as any;
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({
            data: [],
            error: null,
          }),
        }),
      } as any;
    });

    renderWithRouter('log-123', 'Main-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should display viewers
    await waitFor(() => {
      expect(screen.getByText('John Doe')).toBeInTheDocument();
      expect(screen.getByText('Jane Smith')).toBeInTheDocument();
      expect(screen.getByText('Bob Johnson')).toBeInTheDocument();
    });
  });

  it('should handle empty viewed_by array', async () => {
    const mockLog = createMockLog({
      viewed_by: [],
    });
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Main-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should not attempt to fetch viewers
    expect(supabase.from).not.toHaveBeenCalledWith('users');
  });

  it('should handle null viewed_by', async () => {
    const mockLog = createMockLog({
      viewed_by: null,
    });
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Main-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should not attempt to fetch viewers
    expect(supabase.from).not.toHaveBeenCalledWith('users');
  });

  it('should continue loading page even if view tracking fails', async () => {
    const mockLog = createMockLog();
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    // Mock RPC failure
    vi.mocked(supabase.rpc).mockRejectedValue(new Error('RPC failed'));

    renderWithRouter('log-123', 'Main-Contractor', 'user-1');

    // Page should still load successfully
    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
      expect(screen.getByText('Test summary')).toBeInTheDocument();
    });
  });
});

describe('DailyLogDetailPage - Enhanced Features: File Descriptions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockClear();

    vi.mocked(supabaseUtils.fetchLogComments).mockResolvedValue([]);
    vi.mocked(supabase.rpc).mockResolvedValue({ data: null, error: null });
  });

  it('should display file descriptions for attachments', async () => {
    const mockLog = createMockLog();
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    const mockAttachments = [
      {
        id: 'att-1',
        file_url: 'https://example.com/photo1.jpg',
        file_name: 'photo1.jpg',
        file_description_id: 'desc-1',
        file_description: {
          id: 'desc-1',
          description: 'Foundation excavation complete',
          category: 'photo',
        },
      },
      {
        id: 'att-2',
        file_url: 'https://example.com/photo2.jpg',
        file_name: 'photo2.jpg',
        file_description_id: 'desc-2',
        file_description: {
          id: 'desc-2',
          description: 'Concrete pouring in progress',
          category: 'photo',
        },
      },
    ];

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'log_attachments') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({
              data: mockAttachments,
              error: null,
            }),
          }),
        } as any;
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({
            data: [],
            error: null,
          }),
        }),
      } as any;
    });

    renderWithRouter('log-123', 'Main-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should display file descriptions
    await waitFor(() => {
      expect(screen.getByText('Foundation excavation complete')).toBeInTheDocument();
      expect(screen.getByText('Concrete pouring in progress')).toBeInTheDocument();
    });
  });

  it('should allow editing file descriptions', async () => {
    const mockLog = createMockLog();
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    const mockAttachments = [
      {
        id: 'att-1',
        file_url: 'https://example.com/photo1.jpg',
        file_name: 'photo1.jpg',
        file_description_id: 'desc-1',
        file_description: {
          id: 'desc-1',
          description: 'Original description',
          category: 'photo',
        },
      },
    ];

    const mockUpdate = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({
        data: null,
        error: null,
      }),
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'log_attachments') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({
              data: mockAttachments,
              error: null,
            }),
          }),
        } as any;
      }
      if (table === 'file_descriptions') {
        return {
          update: mockUpdate,
        } as any;
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({
            data: [],
            error: null,
          }),
        }),
      } as any;
    });

    renderWithRouter('log-123', 'Main-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should display original description
    await waitFor(() => {
      expect(screen.getByText('Original description')).toBeInTheDocument();
    });

    // Click edit button (assuming there's an edit button)
    const editButtons = screen.getAllByRole('button', { name: /edit/i });
    if (editButtons.length > 0) {
      fireEvent.click(editButtons[0]);

      // Should show textarea
      await waitFor(() => {
        const textarea = screen.getByDisplayValue('Original description');
        expect(textarea).toBeInTheDocument();

        // Edit description
        fireEvent.change(textarea, { target: { value: 'Updated description' } });

        // Save
        const saveButton = screen.getByRole('button', { name: /save/i });
        fireEvent.click(saveButton);
      });

      // Should call update
      await waitFor(() => {
        expect(mockUpdate).toHaveBeenCalledWith({
          description: 'Updated description',
        });
      });
    }
  });

  it('should create new file description if none exists', async () => {
    const mockLog = createMockLog();
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    const mockAttachments = [
      {
        id: 'att-1',
        file_url: 'https://example.com/photo1.jpg',
        file_name: 'photo1.jpg',
        file_description_id: null,
        file_description: null,
      },
    ];

    const mockInsert = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: { id: 'new-desc-1' },
          error: null,
        }),
      }),
    });

    const mockAttachmentUpdate = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({
        data: null,
        error: null,
      }),
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'log_attachments') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({
              data: mockAttachments,
              error: null,
            }),
          }),
          update: mockAttachmentUpdate,
        } as any;
      }
      if (table === 'file_descriptions') {
        return {
          insert: mockInsert,
        } as any;
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({
            data: [],
            error: null,
          }),
        }),
      } as any;
    });

    renderWithRouter('log-123', 'Main-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Click edit/add description button
    const editButtons = screen.getAllByRole('button', { name: /edit|add/i });
    if (editButtons.length > 0) {
      fireEvent.click(editButtons[0]);

      // Enter description
      await waitFor(() => {
        const textarea = screen.getByPlaceholderText(/Add a description/i);
        if (textarea) {
          fireEvent.change(textarea, { target: { value: 'New description' } });

          // Save
          const saveButton = screen.getByRole('button', { name: /save/i });
          fireEvent.click(saveButton);
        }
      });

      // Should create new description
      await waitFor(() => {
        expect(mockInsert).toHaveBeenCalledWith(
          expect.objectContaining({
            description: 'New description',
            category: 'photo',
          })
        );
      });
    }
  });

  it('should display attachments without descriptions', async () => {
    const mockLog = createMockLog();
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    const mockAttachments = [
      {
        id: 'att-1',
        file_url: 'https://example.com/photo1.jpg',
        file_name: 'photo1.jpg',
        file_description_id: null,
        file_description: null,
      },
    ];

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'log_attachments') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({
              data: mockAttachments,
              error: null,
            }),
          }),
        } as any;
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({
            data: [],
            error: null,
          }),
        }),
      } as any;
    });

    renderWithRouter('log-123', 'Main-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should display photo without description
    await waitFor(() => {
      const images = screen.getAllByAltText(/Site photo/i);
      expect(images.length).toBeGreaterThan(0);
    });
  });
});

describe('DailyLogDetailPage - Enhanced Features: Working/Final Workflow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockClear();

    vi.mocked(supabaseUtils.fetchLogComments).mockResolvedValue([]);
    vi.mocked(supabase.rpc).mockResolvedValue({ data: null, error: null });

    // Default mock for attachments
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({
          data: [],
          error: null,
        }),
        maybeSingle: vi.fn().mockResolvedValue({
          data: null,
          error: null,
        }),
      }),
    } as any);
  });

  it('should display Working Version badge for working logs', async () => {
    const mockLog = createMockLog({
      is_final: false,
    });
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Main-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should display Working Version badge
    expect(screen.getByText('Working Version')).toBeInTheDocument();
  });

  it('should display Final Version badge for final logs', async () => {
    const mockLog = createMockLog({
      is_final: true,
      parent_log_id: 'parent-log-123',
    });
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Main-Contractor', 'user-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should display Final Version badge
    expect(screen.getByText('Final Version')).toBeInTheDocument();
  });

  it('should show Create Final Version button for Project Coordinator on working logs', async () => {
    const mockLog = createMockLog({
      is_final: false,
    });
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Project Coordinator', 'coordinator-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should show Create Final Version button
    const createButton = screen.getByRole('button', { name: /Create Final Version/i });
    expect(createButton).toBeInTheDocument();
  });

  it('should NOT show Create Final Version button for non-Project Coordinators', async () => {
    const mockLog = createMockLog({
      is_final: false,
    });
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Main-Contractor', 'main-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should NOT show Create Final Version button
    const createButton = screen.queryByRole('button', { name: /Create Final Version/i });
    expect(createButton).not.toBeInTheDocument();
  });

  it('should NOT show Create Final Version button on final logs', async () => {
    const mockLog = createMockLog({
      is_final: true,
      parent_log_id: 'parent-log-123',
    });
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Project Coordinator', 'coordinator-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should NOT show Create Final Version button
    const createButton = screen.queryByRole('button', { name: /Create Final Version/i });
    expect(createButton).not.toBeInTheDocument();
  });

  it('should create final version when button is clicked', async () => {
    const mockLog = createMockLog({
      is_final: false,
      work_done: 'Completed foundation work',
      work_pending: 'Internal notes about pending work',
      issues: [{ type: 'Delay', description: 'Material delay' }],
      safety_incident: true,
      safety_details: 'Minor incident',
    });
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    const mockInsert = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: { id: 'final-log-123' },
          error: null,
        }),
      }),
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'daily_logs') {
        return {
          insert: mockInsert,
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: null,
                error: null,
              }),
            }),
          }),
        } as any;
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({
            data: [],
            error: null,
          }),
        }),
      } as any;
    });

    renderWithRouter('log-123', 'Project Coordinator', 'coordinator-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Click Create Final Version button
    const createButton = screen.getByRole('button', { name: /Create Final Version/i });
    fireEvent.click(createButton);

    // Should show confirmation modal
    await waitFor(() => {
      const confirmButton = screen.getByRole('button', { name: /Create/i });
      fireEvent.click(confirmButton);
    });

    // Should create final log with curated content
    await waitFor(() => {
      expect(mockInsert).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            job_id: 'job-123',
            is_final: true,
            parent_log_id: 'log-123',
            log_type: 'client_log',
            work_done: 'Completed foundation work',
            work_pending: null, // Excluded from final version
            issues: [], // Excluded from final version
            safety_incident: false, // Excluded from final version
            safety_details: null, // Excluded from final version
          }),
        ])
      );
    });

    // Should navigate to new final log
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/daily-logs/final-log-123');
    });
  });

  it('should display link to related working version from final log', async () => {
    const mockFinalLog = createMockLog({
      id: 'final-log-123',
      is_final: true,
      parent_log_id: 'working-log-123',
    });

    const mockWorkingLog = createMockLog({
      id: 'working-log-123',
      is_final: false,
    });

    vi.mocked(supabaseUtils.fetchDailyLogById).mockImplementation((id: string) => {
      if (id === 'final-log-123') {
        return Promise.resolve(mockFinalLog as any);
      }
      if (id === 'working-log-123') {
        return Promise.resolve(mockWorkingLog as any);
      }
      return Promise.resolve(null);
    });

    renderWithRouter('final-log-123', 'Main-Contractor', 'main-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should display link to working version
    await waitFor(() => {
      expect(screen.getByText(/Working Version Available/i)).toBeInTheDocument();
      const viewButton = screen.getByRole('button', { name: /View Working/i });
      expect(viewButton).toBeInTheDocument();
    });
  });

  it('should display link to related final version from working log', async () => {
    const mockWorkingLog = createMockLog({
      id: 'working-log-123',
      is_final: false,
    });

    const mockFinalLog = createMockLog({
      id: 'final-log-123',
      is_final: true,
      parent_log_id: 'working-log-123',
    });

    vi.mocked(supabaseUtils.fetchDailyLogById).mockImplementation((id: string) => {
      if (id === 'working-log-123') {
        return Promise.resolve(mockWorkingLog as any);
      }
      if (id === 'final-log-123') {
        return Promise.resolve(mockFinalLog as any);
      }
      return Promise.resolve(null);
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'daily_logs') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'final-log-123' },
                error: null,
              }),
            }),
          }),
        } as any;
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({
            data: [],
            error: null,
          }),
        }),
      } as any;
    });

    renderWithRouter('working-log-123', 'Main-Contractor', 'main-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should display link to final version
    await waitFor(() => {
      expect(screen.getByText(/Final Version Available/i)).toBeInTheDocument();
      const viewButton = screen.getByRole('button', { name: /View Final/i });
      expect(viewButton).toBeInTheDocument();
    });
  });

  it('should NOT show related log link if no related version exists', async () => {
    const mockLog = createMockLog({
      is_final: false,
    });
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    renderWithRouter('log-123', 'Main-Contractor', 'main-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should NOT display related log link
    expect(screen.queryByText(/Version Available/i)).not.toBeInTheDocument();
  });

  it('should copy attachments when creating final version', async () => {
    const mockLog = createMockLog({
      is_final: false,
    });
    vi.mocked(supabaseUtils.fetchDailyLogById).mockResolvedValue(mockLog as any);

    const mockAttachments = [
      {
        id: 'att-1',
        file_url: 'https://example.com/photo1.jpg',
        file_name: 'photo1.jpg',
        file_description_id: 'desc-1',
      },
      {
        id: 'att-2',
        file_url: 'https://example.com/photo2.jpg',
        file_name: 'photo2.jpg',
        file_description_id: 'desc-2',
      },
    ];

    const mockLogInsert = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: { id: 'final-log-123' },
          error: null,
        }),
      }),
    });

    const mockAttachmentInsert = vi.fn().mockResolvedValue({
      data: null,
      error: null,
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'daily_logs') {
        return {
          insert: mockLogInsert,
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: null,
                error: null,
              }),
            }),
          }),
        } as any;
      }
      if (table === 'log_attachments') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({
              data: mockAttachments,
              error: null,
            }),
          }),
          insert: mockAttachmentInsert,
        } as any;
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({
            data: [],
            error: null,
          }),
        }),
      } as any;
    });

    renderWithRouter('log-123', 'Project Coordinator', 'coordinator-1');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Click Create Final Version button
    const createButton = screen.getByRole('button', { name: /Create Final Version/i });
    fireEvent.click(createButton);

    // Confirm creation
    await waitFor(() => {
      const confirmButton = screen.getByRole('button', { name: /Create/i });
      fireEvent.click(confirmButton);
    });

    // Should copy attachments to final version
    await waitFor(() => {
      expect(mockAttachmentInsert).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            log_id: 'final-log-123',
            file_url: 'https://example.com/photo1.jpg',
            file_name: 'photo1.jpg',
            file_description_id: 'desc-1',
          }),
          expect.objectContaining({
            log_id: 'final-log-123',
            file_url: 'https://example.com/photo2.jpg',
            file_name: 'photo2.jpg',
            file_description_id: 'desc-2',
          }),
        ])
      );
    });
  });
});
