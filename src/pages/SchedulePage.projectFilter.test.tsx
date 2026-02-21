import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import SchedulePage from './SchedulePage';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';

// Mock dependencies
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/components/shared/JobContextValidator', () => ({
  JobContextValidator: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/use-toast', () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useParams: () => ({ job_id: 'test-job-id' }),
  };
});

describe('SchedulePage - Project Filter Dropdown', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock auth user
    (useAuth as any).mockReturnValue({
      user: { id: 'user-1', role: 'Main-Contractor' },
      authReady: true,
    });
  });

  it('should fetch and populate project filter dropdown with jobs', async () => {
    // Mock jobs data
    const mockJobs = [
      { id: 'job-1', title: 'Project Alpha' },
      { id: 'job-2', title: 'Project Beta' },
      { id: 'job-3', title: 'Project Gamma' },
    ];

    // Mock Supabase responses
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        order: vi.fn().mockResolvedValue({
          data: mockJobs,
          error: null,
        }),
      }),
    });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'jobs') {
        return mockFrom();
      }
      // Mock client_updates query
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            gte: vi.fn().mockReturnValue({
              lt: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({
                  data: [],
                  error: null,
                }),
              }),
            }),
          }),
        }),
      };
    });

    render(
      <BrowserRouter>
        <SchedulePage />
      </BrowserRouter>
    );

    // Wait for jobs to be fetched
    await waitFor(() => {
      expect(mockFrom).toHaveBeenCalled();
    });

    // Verify the filter dropdown is present
    const filterTrigger = screen.getByRole('combobox');
    expect(filterTrigger).toBeInTheDocument();
  });

  it('should display "All Projects" option in filter dropdown', async () => {
    // Mock empty jobs
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        order: vi.fn().mockResolvedValue({
          data: [],
          error: null,
        }),
      }),
    });

    (supabase.from as any).mockImplementation(() => ({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          gte: vi.fn().mockReturnValue({
            lt: vi.fn().mockReturnValue({
              order: vi.fn().mockResolvedValue({
                data: [],
                error: null,
              }),
            }),
          }),
        }),
        order: vi.fn().mockResolvedValue({
          data: [],
          error: null,
        }),
      }),
    }));

    render(
      <BrowserRouter>
        <SchedulePage />
      </BrowserRouter>
    );

    // Wait for component to render
    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // The "All Projects" option should be visible in the select trigger
    expect(screen.getByText('All Projects')).toBeInTheDocument();
  });

  it('should handle error when fetching jobs fails', async () => {
    const mockToast = vi.fn();
    
    vi.mocked(useAuth).mockReturnValue({
      user: { id: 'user-1', role: 'Main-Contractor', name: 'Test User', email: 'test@example.com' },
      authReady: true,
      session: null,
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    // Mock failed jobs fetch
    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'jobs') {
        return {
          select: vi.fn().mockReturnValue({
            order: vi.fn().mockResolvedValue({
              data: null,
              error: { message: 'Database error' },
            }),
          }),
        };
      }
      // Mock client_updates query
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            gte: vi.fn().mockReturnValue({
              lt: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({
                  data: [],
                  error: null,
                }),
              }),
            }),
          }),
        }),
      };
    });

    render(
      <BrowserRouter>
        <SchedulePage />
      </BrowserRouter>
    );

    // Wait for error handling
    await waitFor(() => {
      // The component should still render even if jobs fetch fails
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });
  });
});
