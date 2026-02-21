import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AddDailyLogPage from './AddDailyLogPage';
import { supabase } from '@/lib/supabase';

// Mock Supabase
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    storage: {
      from: vi.fn(),
    },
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

const renderWithRouter = (jobId: string = 'job-123', role: string = 'Sub-Contractor') => {
  mockUseAuth.mockReturnValue({
    user: {
      id: 'user-1',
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
    <MemoryRouter initialEntries={[`/jobs/${jobId}/logs/add`]}>
      <Routes>
        <Route path="/jobs/:jobId/logs/add" element={<AddDailyLogPage />} />
      </Routes>
    </MemoryRouter>
  );
};

describe('AddDailyLogPage - Scope Validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockClear();

    // Default mock for job fetch
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: { title: 'Test Job' },
            error: null,
          }),
        }),
      }),
    } as any);
  });

  it('should display scope category checkboxes', async () => {
    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Should display all scope categories
    expect(screen.getByText('Excavation')).toBeInTheDocument();
    expect(screen.getByText('Concrete')).toBeInTheDocument();
    expect(screen.getByText('Framing')).toBeInTheDocument();
    expect(screen.getByText('MEP (Mechanical, Electrical, Plumbing)')).toBeInTheDocument();
    expect(screen.getByText('Finishes')).toBeInTheDocument();
    expect(screen.getByText('Landscaping')).toBeInTheDocument();
    expect(screen.getByText('Other')).toBeInTheDocument();
  });

  it('should allow selecting multiple scope categories', async () => {
    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Select multiple categories
    const excavationCheckbox = screen.getByLabelText('Excavation');
    const concreteCheckbox = screen.getByLabelText('Concrete');

    fireEvent.click(excavationCheckbox);
    fireEvent.click(concreteCheckbox);

    // Both should be checked
    expect(excavationCheckbox).toBeChecked();
    expect(concreteCheckbox).toBeChecked();
  });

  it('should show other_scope text field when category 6 (Other) is selected', async () => {
    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Initially, other_scope field should not be visible
    expect(screen.queryByPlaceholderText(/Please specify/i)).not.toBeInTheDocument();

    // Select Other category
    const otherCheckbox = screen.getByLabelText('Other');
    fireEvent.click(otherCheckbox);

    // other_scope field should now be visible
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Please specify/i)).toBeInTheDocument();
    });
  });

  it('should hide other_scope text field when category 6 (Other) is deselected', async () => {
    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Select Other category
    const otherCheckbox = screen.getByLabelText('Other');
    fireEvent.click(otherCheckbox);

    // other_scope field should be visible
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Please specify/i)).toBeInTheDocument();
    });

    // Deselect Other category
    fireEvent.click(otherCheckbox);

    // other_scope field should be hidden
    await waitFor(() => {
      expect(screen.queryByPlaceholderText(/Please specify/i)).not.toBeInTheDocument();
    });
  });

  it('should require other_scope when category 6 (Other) is selected', async () => {
    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Fill in required work done field
    const workDoneTextarea = screen.getByPlaceholderText(/Installed electrical wiring/i);
    fireEvent.change(workDoneTextarea, { target: { value: 'Completed work' } });

    // Select Other category
    const otherCheckbox = screen.getByLabelText('Other');
    fireEvent.click(otherCheckbox);

    // Do NOT fill in other_scope

    // Submit form
    const submitButton = screen.getByRole('button', { name: /Submit Site Report/i });
    fireEvent.click(submitButton);

    // Should show validation error
    await waitFor(() => {
      expect(screen.getByText(/Please specify the other scope category/i)).toBeInTheDocument();
    });
  });

  it('should accept form when category 6 (Other) is selected with other_scope filled', async () => {
    const mockInsert = vi.fn().mockResolvedValue({
      data: { id: 'log-123' },
      error: null,
    });

    const mockSelect = vi.fn().mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: { id: 'log-123' },
        error: null,
      }),
    });

    const mockUpdate = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({
        data: null,
        error: null,
      }),
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'jobs') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { title: 'Test Job' },
                error: null,
              }),
            }),
          }),
          update: mockUpdate,
        } as any;
      }
      if (table === 'daily_logs') {
        return {
          insert: mockInsert,
          select: mockSelect,
        } as any;
      }
      return {} as any;
    });

    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Fill in required work done field
    const workDoneTextarea = screen.getByPlaceholderText(/Installed electrical wiring/i);
    fireEvent.change(workDoneTextarea, { target: { value: 'Completed work' } });

    // Select Other category
    const otherCheckbox = screen.getByLabelText('Other');
    fireEvent.click(otherCheckbox);

    // Fill in other_scope
    await waitFor(() => {
      const otherScopeInput = screen.getByPlaceholderText(/Please specify/i);
      fireEvent.change(otherScopeInput, { target: { value: 'Custom scope description' } });
    });

    // Submit form
    const submitButton = screen.getByRole('button', { name: /Submit Site Report/i });
    fireEvent.click(submitButton);

    // Should submit successfully with scope and other_scope
    await waitFor(() => {
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          scope: expect.arrayContaining([6]),
          other_scope: 'Custom scope description',
        })
      );
    });
  });

  it('should submit with scope array when categories are selected without Other', async () => {
    const mockInsert = vi.fn().mockResolvedValue({
      data: { id: 'log-123' },
      error: null,
    });

    const mockSelect = vi.fn().mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: { id: 'log-123' },
        error: null,
      }),
    });

    const mockUpdate = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({
        data: null,
        error: null,
      }),
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'jobs') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { title: 'Test Job' },
                error: null,
              }),
            }),
          }),
          update: mockUpdate,
        } as any;
      }
      if (table === 'daily_logs') {
        return {
          insert: mockInsert,
          select: mockSelect,
        } as any;
      }
      return {} as any;
    });

    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Fill in required work done field
    const workDoneTextarea = screen.getByPlaceholderText(/Installed electrical wiring/i);
    fireEvent.change(workDoneTextarea, { target: { value: 'Completed work' } });

    // Select Excavation (0) and Concrete (1)
    const excavationCheckbox = screen.getByLabelText('Excavation');
    const concreteCheckbox = screen.getByLabelText('Concrete');
    fireEvent.click(excavationCheckbox);
    fireEvent.click(concreteCheckbox);

    // Submit form
    const submitButton = screen.getByRole('button', { name: /Submit Site Report/i });
    fireEvent.click(submitButton);

    // Should submit with scope array [0, 1] and null other_scope
    await waitFor(() => {
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          scope: expect.arrayContaining([0, 1]),
          other_scope: null,
        })
      );
    });
  });

  it('should submit with null scope when no categories are selected', async () => {
    const mockInsert = vi.fn().mockResolvedValue({
      data: { id: 'log-123' },
      error: null,
    });

    const mockSelect = vi.fn().mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: { id: 'log-123' },
        error: null,
      }),
    });

    const mockUpdate = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({
        data: null,
        error: null,
      }),
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'jobs') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { title: 'Test Job' },
                error: null,
              }),
            }),
          }),
          update: mockUpdate,
        } as any;
      }
      if (table === 'daily_logs') {
        return {
          insert: mockInsert,
          select: mockSelect,
        } as any;
      }
      return {} as any;
    });

    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Fill in required work done field
    const workDoneTextarea = screen.getByPlaceholderText(/Installed electrical wiring/i);
    fireEvent.change(workDoneTextarea, { target: { value: 'Completed work' } });

    // Do NOT select any scope categories

    // Submit form
    const submitButton = screen.getByRole('button', { name: /Submit Site Report/i });
    fireEvent.click(submitButton);

    // Should submit with null scope
    await waitFor(() => {
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          scope: null,
          other_scope: null,
        })
      );
    });
  });

  it('should clear other_scope when category 6 (Other) is deselected', async () => {
    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Select Other category
    const otherCheckbox = screen.getByLabelText('Other');
    fireEvent.click(otherCheckbox);

    // Fill in other_scope
    await waitFor(() => {
      const otherScopeInput = screen.getByPlaceholderText(/Please specify/i);
      fireEvent.change(otherScopeInput, { target: { value: 'Custom scope' } });
      expect(otherScopeInput).toHaveValue('Custom scope');
    });

    // Deselect Other category
    fireEvent.click(otherCheckbox);

    // Select Other again
    fireEvent.click(otherCheckbox);

    // other_scope should be cleared
    await waitFor(() => {
      const otherScopeInput = screen.getByPlaceholderText(/Please specify/i);
      expect(otherScopeInput).toHaveValue('');
    });
  });

  it('should work for Project Coordinator creating client logs', async () => {
    const mockInsert = vi.fn().mockResolvedValue({
      data: { id: 'log-123' },
      error: null,
    });

    const mockSelect = vi.fn().mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: { id: 'log-123' },
        error: null,
      }),
    });

    const mockUpdate = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({
        data: null,
        error: null,
      }),
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'jobs') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { title: 'Test Job' },
                error: null,
              }),
            }),
          }),
          update: mockUpdate,
        } as any;
      }
      if (table === 'daily_logs') {
        return {
          insert: mockInsert,
          select: mockSelect,
        } as any;
      }
      return {} as any;
    });

    renderWithRouter('job-123', 'Project Coordinator');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Fill in required summary field
    const summaryTextarea = screen.getByPlaceholderText(/The project is progressing/i);
    fireEvent.change(summaryTextarea, { target: { value: 'Project update' } });

    // Select Other category
    const otherCheckbox = screen.getByLabelText('Other');
    fireEvent.click(otherCheckbox);

    // Fill in other_scope
    await waitFor(() => {
      const otherScopeInput = screen.getByPlaceholderText(/Please specify/i);
      fireEvent.change(otherScopeInput, { target: { value: 'Site cleanup' } });
    });

    // Submit form
    const submitButton = screen.getByRole('button', { name: /Publish Client Update/i });
    fireEvent.click(submitButton);

    // Should submit with scope and other_scope
    await waitFor(() => {
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          log_type: 'client_log',
          scope: expect.arrayContaining([6]),
          other_scope: 'Site cleanup',
        })
      );
    });
  });
});
