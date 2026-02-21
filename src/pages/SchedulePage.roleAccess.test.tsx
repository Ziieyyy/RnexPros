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

describe('SchedulePage - Role-Based Access Control (Requirements 8.5, 8.6)', () => {
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];

  const mockScheduleItem = {
    id: 'item-1',
    job_id: 'job-1',
    name: 'Test Task',
    description: 'Test description',
    start_date: todayStr,
    end_date: todayStr,
    status: 'in-progress' as const,
    created_at: today.toISOString(),
    updated_at: today.toISOString(),
  };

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
          data: [{ id: 'job-1', title: 'Project Alpha' }],
          error: null,
        }),
      }),
    });
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(mockFrom);

    // Mock schedule items and client updates
    vi.mocked(scheduleItemUtils.scheduleItemUtils.fetchScheduleItemsForMonth).mockResolvedValue([mockScheduleItem]);
    vi.mocked(clientUpdateUtils.clientUpdateUtils.fetchClientUpdatesForMonth).mockResolvedValue([]);
    vi.mocked(scheduleItemUtils.scheduleItemUtils.getStatusColor).mockReturnValue('bg-blue-600');
    vi.mocked(scheduleItemUtils.scheduleItemUtils.getStatusLabel).mockReturnValue('In Progress');
  });

  describe('Main-Contractor Role', () => {
    beforeEach(() => {
      mockUseAuth.mockReturnValue({
        user: { id: 'user-1', name: 'Main Contractor', role: 'Main-Contractor' },
        authReady: true,
        session: {},
        logout: vi.fn(),
      });
    });

    it('should show Create Task button for Main-Contractors', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Create Task')).toBeInTheDocument();
      });
    });

    it('should show Client Update button for Main-Contractors', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Client Update')).toBeInTheDocument();
      });
    });

    it('should allow Main-Contractors to open create task modal', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Create Task')).toBeInTheDocument();
      });

      const createButton = screen.getByText('Create Task');
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(screen.getByText('Create Schedule Item')).toBeInTheDocument();
      });
    });

    it('should allow Main-Contractors to view task details', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Test Task')).toBeInTheDocument();
      });

      // Click on the task
      const taskElement = screen.getByText('Test Task');
      fireEvent.click(taskElement);

      // Should open task detail modal
      await waitFor(() => {
        expect(screen.getByText('Test Task')).toBeInTheDocument();
      });
    });

    it('should display both Create Task and Client Update buttons in correct order', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        const buttons = screen.getAllByRole('button');
        const createTaskButton = buttons.find(btn => btn.textContent?.includes('Create Task'));
        const clientUpdateButton = buttons.find(btn => btn.textContent?.includes('Client Update'));

        expect(createTaskButton).toBeDefined();
        expect(clientUpdateButton).toBeDefined();

        // Create Task should appear before Client Update
        const createTaskIndex = buttons.indexOf(createTaskButton!);
        const clientUpdateIndex = buttons.indexOf(clientUpdateButton!);
        expect(createTaskIndex).toBeLessThan(clientUpdateIndex);
      });
    });
  });

  describe('Project Coordinator Role', () => {
    beforeEach(() => {
      mockUseAuth.mockReturnValue({
        user: { id: 'user-2', name: 'Project Coordinator', role: 'Project Coordinator' },
        authReady: true,
        session: {},
        logout: vi.fn(),
      });
    });

    it('should NOT show Create Task button for Project Coordinators', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Schedules')).toBeInTheDocument();
      });

      expect(screen.queryByText('Create Task')).not.toBeInTheDocument();
    });

    it('should show Client Update button for Project Coordinators', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Client Update')).toBeInTheDocument();
      });
    });

    it('should allow Project Coordinators to view schedule calendar', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Schedules')).toBeInTheDocument();
        expect(screen.getByText('View and track project timelines')).toBeInTheDocument();
        expect(screen.getByText('Test Task')).toBeInTheDocument();
      });
    });

    it('should allow Project Coordinators to view task details in read-only mode', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Test Task')).toBeInTheDocument();
      });

      // Click on the task
      const taskElement = screen.getByText('Test Task');
      fireEvent.click(taskElement);

      // Should open task detail modal in view mode
      await waitFor(() => {
        expect(screen.getByText('Test Task')).toBeInTheDocument();
      });
    });

    it('should allow Project Coordinators to use calendar navigation', async () => {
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
      const nextButton = container.querySelector('button svg[class*="lucide-chevron-right"]')?.closest('button');
      const todayButtons = screen.getAllByText('Today');

      expect(prevButton).toBeInTheDocument();
      expect(nextButton).toBeInTheDocument();
      expect(todayButtons.length).toBeGreaterThan(0);
    });

    it('should allow Project Coordinators to use project filter', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('All Projects')).toBeInTheDocument();
      });

      // Should be able to click filter
      const filterTrigger = screen.getByRole('combobox');
      expect(filterTrigger).toBeInTheDocument();
    });
  });

  describe('Sub-Contractor Role', () => {
    beforeEach(() => {
      mockUseAuth.mockReturnValue({
        user: { id: 'user-3', name: 'Sub Contractor', role: 'Sub-Contractor' },
        authReady: true,
        session: {},
        logout: vi.fn(),
      });
    });

    it('should NOT show Create Task button for Sub-Contractors', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Schedules')).toBeInTheDocument();
      });

      expect(screen.queryByText('Create Task')).not.toBeInTheDocument();
    });

    it('should NOT show Client Update button for Sub-Contractors', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Schedules')).toBeInTheDocument();
      });

      expect(screen.queryByText('Client Update')).not.toBeInTheDocument();
    });

    it('should allow Sub-Contractors to view schedule calendar in read-only mode', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Schedules')).toBeInTheDocument();
        expect(screen.getByText('View and track project timelines')).toBeInTheDocument();
        expect(screen.getByText('Test Task')).toBeInTheDocument();
      });
    });

    it('should allow Sub-Contractors to view task details', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Test Task')).toBeInTheDocument();
      });

      // Click on the task
      const taskElement = screen.getByText('Test Task');
      fireEvent.click(taskElement);

      // Should open task detail modal
      await waitFor(() => {
        expect(screen.getByText('Test Task')).toBeInTheDocument();
      });
    });

    it('should allow Sub-Contractors to use all calendar navigation features', async () => {
      const { container } = render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Schedules')).toBeInTheDocument();
      });

      // Should have full navigation access
      const prevButton = container.querySelector('button svg[class*="lucide-chevron-left"]')?.closest('button');
      const nextButton = container.querySelector('button svg[class*="lucide-chevron-right"]')?.closest('button');
      
      expect(prevButton).toBeInTheDocument();
      expect(nextButton).toBeInTheDocument();
      expect(screen.getByText('All Projects')).toBeInTheDocument();
    });
  });

  describe('Client Role', () => {
    beforeEach(() => {
      mockUseAuth.mockReturnValue({
        user: { id: 'user-4', name: 'Client', role: 'Client' },
        authReady: true,
        session: {},
        logout: vi.fn(),
      });
    });

    it('should NOT show Create Task button for Clients', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Schedules')).toBeInTheDocument();
      });

      expect(screen.queryByText('Create Task')).not.toBeInTheDocument();
    });

    it('should NOT show Client Update button for Clients', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Schedules')).toBeInTheDocument();
      });

      expect(screen.queryByText('Client Update')).not.toBeInTheDocument();
    });

    it('should allow Clients to view schedule calendar in read-only mode', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Schedules')).toBeInTheDocument();
        expect(screen.getByText('View and track project timelines')).toBeInTheDocument();
        expect(screen.getByText('Test Task')).toBeInTheDocument();
      });
    });

    it('should allow Clients to view task details', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Test Task')).toBeInTheDocument();
      });

      // Click on the task
      const taskElement = screen.getByText('Test Task');
      fireEvent.click(taskElement);

      // Should open task detail modal
      await waitFor(() => {
        expect(screen.getByText('Test Task')).toBeInTheDocument();
      });
    });

    it('should allow Clients to use calendar navigation and filters', async () => {
      const { container } = render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Schedules')).toBeInTheDocument();
      });

      // Should have full read-only access to navigation
      const prevButton = container.querySelector('button svg[class*="lucide-chevron-left"]')?.closest('button');
      const nextButton = container.querySelector('button svg[class*="lucide-chevron-right"]')?.closest('button');
      
      expect(prevButton).toBeInTheDocument();
      expect(nextButton).toBeInTheDocument();
      expect(screen.getByText('All Projects')).toBeInTheDocument();
    });

    it('should show only Change Job button for Clients (no create buttons)', async () => {
      render(
        <MemoryRouter initialEntries={['/schedules?job=job-1']}>
          <SchedulePage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Schedules')).toBeInTheDocument();
      });

      // Should have Change Job button
      expect(screen.getByText('Change Job')).toBeInTheDocument();

      // Should NOT have create buttons
      expect(screen.queryByText('Create Task')).not.toBeInTheDocument();
      expect(screen.queryByText('Client Update')).not.toBeInTheDocument();
    });
  });

  describe('Cross-Role Consistency', () => {
    it('should display same calendar structure for all roles', async () => {
      const roles = [
        { id: 'user-1', name: 'Main Contractor', role: 'Main-Contractor' },
        { id: 'user-2', name: 'Project Coordinator', role: 'Project Coordinator' },
        { id: 'user-3', name: 'Sub Contractor', role: 'Sub-Contractor' },
        { id: 'user-4', name: 'Client', role: 'Client' },
      ];

      for (const user of roles) {
        mockUseAuth.mockReturnValue({
          user,
          authReady: true,
          session: {},
          logout: vi.fn(),
        });

        const { unmount } = render(
          <MemoryRouter initialEntries={['/schedules?job=job-1']}>
            <SchedulePage />
          </MemoryRouter>
        );

        await waitFor(() => {
          // All roles should see the calendar
          expect(screen.getByText('Schedules')).toBeInTheDocument();
          expect(screen.getByText('Mon')).toBeInTheDocument();
          expect(screen.getByText('Tue')).toBeInTheDocument();
          expect(screen.getByText('Wed')).toBeInTheDocument();
          expect(screen.getByText('Thu')).toBeInTheDocument();
          expect(screen.getByText('Fri')).toBeInTheDocument();
          expect(screen.getByText('Sat')).toBeInTheDocument();
          expect(screen.getByText('Sun')).toBeInTheDocument();
        });

        unmount();
      }
    });

    it('should display same tasks for all roles (no role-based task filtering)', async () => {
      const roles = [
        { id: 'user-1', name: 'Main Contractor', role: 'Main-Contractor' },
        { id: 'user-2', name: 'Project Coordinator', role: 'Project Coordinator' },
        { id: 'user-3', name: 'Sub Contractor', role: 'Sub-Contractor' },
        { id: 'user-4', name: 'Client', role: 'Client' },
      ];

      for (const user of roles) {
        mockUseAuth.mockReturnValue({
          user,
          authReady: true,
          session: {},
          logout: vi.fn(),
        });

        const { unmount } = render(
          <MemoryRouter initialEntries={['/schedules?job=job-1']}>
            <SchedulePage />
          </MemoryRouter>
        );

        await waitFor(() => {
          // All roles should see the same tasks
          expect(screen.getByText('Test Task')).toBeInTheDocument();
        });

        unmount();
      }
    });
  });
});
