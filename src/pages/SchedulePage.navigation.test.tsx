import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SchedulePage from './SchedulePage';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import * as scheduleItemUtils from '@/lib/supabase-schedule-items';
import * as clientUpdateUtils from '@/lib/supabase-client-updates';

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
  },
}));
vi.mock('@/lib/supabase-schedule-items');
vi.mock('@/lib/supabase-client-updates');

const mockUseAuth = useAuth as ReturnType<typeof vi.fn>;

describe('SchedulePage - Calendar Navigation (Requirements 8.1, 8.2)', () => {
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
        order: vi.fn().mockResolvedValue({
          data: [
            { id: 'job-1', title: 'Project Alpha' },
            { id: 'job-2', title: 'Project Beta' },
          ],
          error: null,
        }),
      }),
    });
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(mockFrom);

    // Mock schedule items and client updates
    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue([]);
    vi.mocked(clientUpdateUtils.clientUpdateUtils.fetchClientUpdatesForMonth).mockResolvedValue([]);
  });

  it('should navigate to previous month when Previous Month button is clicked', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    // Wait for initial render
    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Get current month display
    const currentDate = new Date();
    const currentMonthYear = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
    expect(screen.getByText(currentMonthYear)).toBeInTheDocument();

    // Click previous month button
    const prevButton = container.querySelector('button svg[class*="lucide-chevron-left"]')?.closest('button');
    expect(prevButton).toBeInTheDocument();
    fireEvent.click(prevButton!);

    // Verify month changed
    await waitFor(() => {
      const prevMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
      const prevMonthYear = prevMonth.toLocaleString('default', { month: 'long', year: 'numeric' });
      expect(screen.getByText(prevMonthYear)).toBeInTheDocument();
    });
  });

  it('should navigate to next month when Next Month button is clicked', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    // Wait for initial render
    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Get current month display
    const currentDate = new Date();
    const currentMonthYear = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
    expect(screen.getByText(currentMonthYear)).toBeInTheDocument();

    // Click next month button
    const nextButton = container.querySelector('button svg[class*="lucide-chevron-right"]')?.closest('button');
    expect(nextButton).toBeInTheDocument();
    fireEvent.click(nextButton!);

    // Verify month changed
    await waitFor(() => {
      const nextMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);
      const nextMonthYear = nextMonth.toLocaleString('default', { month: 'long', year: 'numeric' });
      expect(screen.getByText(nextMonthYear)).toBeInTheDocument();
    });
  });

  it('should navigate to current month when Today button is clicked', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    // Wait for initial render
    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Navigate to previous month first
    const prevButton = container.querySelector('button svg[class*="lucide-chevron-left"]')?.closest('button');
    fireEvent.click(prevButton!);

    // Wait for month to change
    await waitFor(() => {
      const prevMonth = new Date();
      prevMonth.setMonth(prevMonth.getMonth() - 1);
      const prevMonthYear = prevMonth.toLocaleString('default', { month: 'long', year: 'numeric' });
      expect(screen.getByText(prevMonthYear)).toBeInTheDocument();
    });

    // Click Today button
    const todayButtons = screen.getAllByText('Today');
    const todayButton = todayButtons.find(el => el.tagName === 'BUTTON');
    expect(todayButton).toBeInTheDocument();
    fireEvent.click(todayButton!);

    // Verify we're back to current month
    await waitFor(() => {
      const currentDate = new Date();
      const currentMonthYear = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
      expect(screen.getByText(currentMonthYear)).toBeInTheDocument();
    });
  });

  it('should update calendar display when navigating between months', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Navigate to next month
    const nextButton = container.querySelector('button svg[class*="lucide-chevron-right"]')?.closest('button');
    fireEvent.click(nextButton!);

    // Verify fetchScheduleItemsForMonth was called again
    await waitFor(() => {
      expect(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).toHaveBeenCalledTimes(2);
    });
  });

  it('should maintain job context when navigating between months', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Navigate to previous month
    const prevButton = container.querySelector('button svg[class*="lucide-chevron-left"]')?.closest('button');
    fireEvent.click(prevButton!);

    // Verify job context is still present
    await waitFor(() => {
      expect(screen.getByText('Change Job')).toBeInTheDocument();
    });
  });

  it('should handle rapid navigation clicks without errors', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Rapidly click next month multiple times
    const nextButton = container.querySelector('button svg[class*="lucide-chevron-right"]')?.closest('button');
    fireEvent.click(nextButton!);
    fireEvent.click(nextButton!);
    fireEvent.click(nextButton!);

    // Should not crash and should show a valid month
    await waitFor(() => {
      const monthDisplay = screen.getByText(/\w+ \d{4}/);
      expect(monthDisplay).toBeInTheDocument();
    });
  });

  it('should navigate across year boundaries correctly', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Navigate back 12 months to go to previous year
    const prevButton = container.querySelector('button svg[class*="lucide-chevron-left"]')?.closest('button');
    
    for (let i = 0; i < 12; i++) {
      fireEvent.click(prevButton!);
    }

    // Verify we're in the previous year
    await waitFor(() => {
      const currentDate = new Date();
      const prevYear = currentDate.getFullYear() - 1;
      const displayText = screen.getByText(/\w+ \d{4}/).textContent;
      expect(displayText).toContain(prevYear.toString());
    });
  });
});
