import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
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

describe('SchedulePage - Read-Only View for Non-Main-Contractors (Task 11.7)', () => {
  beforeEach(() => {
    vi.clearAllMocks();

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
          data: [],
          error: null,
        }),
      }),
    });
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(mockFrom);
  });

  it('should hide Create Task button for Sub-Contractors', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', name: 'Test User', role: 'Sub-Contractor' },
      authReady: true,
      session: {},
      logout: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Create Task button should NOT be visible
    expect(screen.queryByText('Create Task')).not.toBeInTheDocument();
  });

  it('should hide Create Task button for Project Coordinators', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', name: 'Test User', role: 'Project Coordinator' },
      authReady: true,
      session: {},
      logout: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Create Task button should NOT be visible
    expect(screen.queryByText('Create Task')).not.toBeInTheDocument();
  });

  it('should hide Create Task button for Clients', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', name: 'Test User', role: 'Client' },
      authReady: true,
      session: {},
      logout: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Create Task button should NOT be visible
    expect(screen.queryByText('Create Task')).not.toBeInTheDocument();
  });

  it('should show Create Task button for Main-Contractors', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', name: 'Test User', role: 'Main-Contractor' },
      authReady: true,
      session: {},
      logout: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Create Task button SHOULD be visible for Main-Contractors
    expect(screen.getByText('Create Task')).toBeInTheDocument();
  });

  it('should allow non-Main-Contractors to view schedule calendar', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', name: 'Test User', role: 'Sub-Contractor' },
      authReady: true,
      session: {},
      logout: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      // Should be able to view the schedule calendar
      expect(screen.getByText('Schedules')).toBeInTheDocument();
      expect(screen.getByText('View and track project timelines')).toBeInTheDocument();
      
      // Should see calendar controls
      expect(screen.getAllByText('Today').length).toBeGreaterThan(0);
      expect(screen.getByText('All Projects')).toBeInTheDocument();
      
      // Should see weekday headers
      expect(screen.getByText('Mon')).toBeInTheDocument();
      expect(screen.getByText('Tue')).toBeInTheDocument();
    });
  });

  it('should allow non-Main-Contractors to use calendar navigation', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', name: 'Test User', role: 'Client' },
      authReady: true,
      session: {},
      logout: vi.fn(),
    });

    const { container } = render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Should have navigation controls
    const prevButton = container.querySelector('button svg[class*="lucide-chevron-left"]')?.closest('button');
    expect(prevButton).toBeInTheDocument();

    const nextButton = container.querySelector('button svg[class*="lucide-chevron-right"]')?.closest('button');
    expect(nextButton).toBeInTheDocument();

    const todayButtons = screen.getAllByText('Today');
    expect(todayButtons.length).toBeGreaterThan(0);
  });

  it('should allow non-Main-Contractors to use project filter', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', name: 'Test User', role: 'Project Coordinator' },
      authReady: true,
      session: {},
      logout: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Should have project filter dropdown
    expect(screen.getByText('All Projects')).toBeInTheDocument();
  });

  it('should show Client Update button for Project Coordinators', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', name: 'Test User', role: 'Project Coordinator' },
      authReady: true,
      session: {},
      logout: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Project Coordinators should see Client Update button
    expect(screen.getByText('Client Update')).toBeInTheDocument();
    
    // But NOT Create Task button
    expect(screen.queryByText('Create Task')).not.toBeInTheDocument();
  });

  it('should hide both Create Task and Client Update buttons for Sub-Contractors', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', name: 'Test User', role: 'Sub-Contractor' },
      authReady: true,
      session: {},
      logout: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Sub-Contractors should NOT see either button
    expect(screen.queryByText('Create Task')).not.toBeInTheDocument();
    expect(screen.queryByText('Client Update')).not.toBeInTheDocument();
  });

  it('should hide both Create Task and Client Update buttons for Clients', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', name: 'Test User', role: 'Client' },
      authReady: true,
      session: {},
      logout: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/schedules?job=job-1']}>
        <SchedulePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Schedules')).toBeInTheDocument();
    });

    // Clients should NOT see either button
    expect(screen.queryByText('Create Task')).not.toBeInTheDocument();
    expect(screen.queryByText('Client Update')).not.toBeInTheDocument();
  });
});
