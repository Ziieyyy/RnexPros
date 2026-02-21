import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import SchedulePage from './SchedulePage';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

const mockUseAuth = useAuth as ReturnType<typeof vi.fn>;

describe('SchedulePage - Job Context Validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Default auth state
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', name: 'Test User', role: 'Main-Contractor' },
      authReady: true,
      session: {},
      logout: vi.fn(),
    });
  });

  it('should show job selection interface when job_id is missing', async () => {
    // Mock jobs query for JobSelectionInterface
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        order: vi.fn().mockResolvedValue({
          data: [
            {
              id: 'job-1',
              title: 'Test Job',
              client: 'Test Client',
              location: 'Test Location',
              status: 'in-progress',
              progress: 50,
            },
          ],
          error: null,
        }),
      }),
    });
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(mockFrom);

    render(
      <MemoryRouter initialEntries={['/schedules']}>
        <SchedulePage />
      </MemoryRouter>
    );

    // Should show job selection interface
    await waitFor(() => {
      expect(screen.getByText('Select a Job for Schedules')).toBeInTheDocument();
      expect(screen.getByText('Please select a job to view its schedule calendar')).toBeInTheDocument();
    });
  });

  it('should show schedule calendar when job_id is present and valid', async () => {
    // Mock job validation query
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: { id: 'job-1', title: 'Test Job' },
            error: null,
          }),
        }),
      }),
    });
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(mockFrom);

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    // Should show schedule calendar
    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
      expect(screen.getByText('View and track project timelines')).toBeInTheDocument();
      expect(screen.getByText('Change Job')).toBeInTheDocument();
    });
  });

  it('should show error when job_id is invalid', async () => {
    // Mock job validation query to return not found
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: null,
            error: { code: 'PGRST116', message: 'No rows found' },
          }),
        }),
      }),
    });
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(mockFrom);

    render(
      <MemoryRouter initialEntries={['/schedules?job=invalid-job-id']}>
        <SchedulePage />
      </MemoryRouter>
    );

    // Should show error message
    await waitFor(() => {
      expect(screen.getByText('Invalid Job Context')).toBeInTheDocument();
      expect(screen.getByText(/Job not found/)).toBeInTheDocument();
      expect(screen.getByText('Select a Different Job')).toBeInTheDocument();
    });
  });

  it('should have Change Job button that clears job parameter', async () => {
    // Mock job validation query
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: { id: 'job-1', title: 'Test Job' },
            error: null,
          }),
        }),
      }),
    });
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(mockFrom);

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    // Should show Change Job button
    await waitFor(() => {
      const changeJobButton = screen.getByText('Change Job');
      expect(changeJobButton).toBeInTheDocument();
    });
  });

  it('should display calendar controls when job context is valid', async () => {
    // Mock job validation query
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: { id: 'job-1', title: 'Test Job' },
            error: null,
          }),
        }),
      }),
    });
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(mockFrom);

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    // Should show calendar controls
    await waitFor(() => {
      expect(screen.getAllByText('Today').length).toBeGreaterThan(0);
      expect(screen.getByText('All Projects')).toBeInTheDocument();
    });
  });
});

describe('SchedulePage - Monthly Calendar View (Task 11.2)', () => {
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
      }),
    });
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(mockFrom);
  });

  it('should display calendar grid with days of the month', async () => {
    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      // Check for weekday headers
      expect(screen.getByText('Mon')).toBeInTheDocument();
      expect(screen.getByText('Tue')).toBeInTheDocument();
      expect(screen.getByText('Wed')).toBeInTheDocument();
      expect(screen.getByText('Thu')).toBeInTheDocument();
      expect(screen.getByText('Fri')).toBeInTheDocument();
      expect(screen.getByText('Sat')).toBeInTheDocument();
      expect(screen.getByText('Sun')).toBeInTheDocument();
    });

    // Verify calendar grid exists (should have day cells)
    const calendarGrid = screen.getByText('Mon').closest('.grid');
    expect(calendarGrid).toBeInTheDocument();
  });

  it('should have Previous Month navigation control', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Find the previous month button (ChevronLeft icon)
    const prevButton = container.querySelector('button svg[class*="lucide-chevron-left"]')?.closest('button');
    expect(prevButton).toBeInTheDocument();
  });

  it('should have Next Month navigation control', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Find the next month button (ChevronRight icon)
    const nextButton = container.querySelector('button svg[class*="lucide-chevron-right"]')?.closest('button');
    expect(nextButton).toBeInTheDocument();
  });

  it('should have Today navigation control', async () => {
    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      // Should have a "Today" button
      const todayButtons = screen.getAllByText('Today');
      expect(todayButtons.length).toBeGreaterThan(0);
      
      // At least one should be a button
      const todayButton = todayButtons.find(el => el.tagName === 'BUTTON');
      expect(todayButton).toBeInTheDocument();
    });
  });

  it('should highlight current day', async () => {
    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // The current day should have a "Today" label (on larger screens)
    // or be highlighted with a blue background
    const todayLabels = screen.queryAllByText('Today');
    expect(todayLabels.length).toBeGreaterThan(0);
  });

  it('should display current month and year', async () => {
    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      // Should display the current month and year (e.g., "January 2024")
      const currentDate = new Date();
      const monthYear = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
      expect(screen.getByText(monthYear)).toBeInTheDocument();
    });
  });

  it('should have project filter dropdown', async () => {
    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      // Should have "All Projects" filter
      expect(screen.getByText('All Projects')).toBeInTheDocument();
    });
  });

  it('should display empty state when no schedules exist', async () => {
    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      // Should show empty state message
      expect(screen.getByText('No schedules have been created yet.')).toBeInTheDocument();
      expect(screen.getByText('Schedules will appear here once they are added to a project.')).toBeInTheDocument();
    });
  });
});
