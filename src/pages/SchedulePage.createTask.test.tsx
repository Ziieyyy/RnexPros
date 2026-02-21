import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import SchedulePage from './SchedulePage';
import * as AuthContextModule from '@/contexts/AuthContext';
import { scheduleItemUtils } from '@/lib/supabase-schedule-items';

// Mock the AuthContext
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}));

// Mock Supabase
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          order: vi.fn(() => ({
            data: [],
            error: null,
          })),
        })),
        order: vi.fn(() => ({
          data: [],
          error: null,
        })),
      })),
    })),
  },
}));

// Mock schedule item utils
vi.mock('@/lib/supabase-schedule-items', () => ({
  scheduleItemUtils: {
    fetchScheduleItemsForMonth: vi.fn().mockResolvedValue([]),
    createScheduleItem: vi.fn(),
    updateScheduleItem: vi.fn(),
    deleteScheduleItem: vi.fn(),
    getStatusLabel: (status: string) => status,
    getStatusColor: (status: string) => 'bg-blue-500',
  },
  ScheduleItem: {},
  ScheduleItemInput: {},
}));

// Mock client updates
vi.mock('@/lib/supabase-client-updates', () => ({
  clientUpdateUtils: {
    fetchClientUpdatesForMonth: vi.fn().mockResolvedValue([]),
    getProgressStatusLabel: (status: string) => status,
  },
  ClientUpdate: {},
}));

// Mock toast
vi.mock('@/components/ui/use-toast', () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

const mockMainContractorUser = {
  id: 'user-1',
  name: 'Main Contractor',
  email: 'main@test.com',
  role: 'Main-Contractor' as const,
  created_at: '2024-01-01T00:00:00Z',
};

const mockProjectCoordinatorUser = {
  id: 'user-2',
  name: 'Project Coordinator',
  email: 'coordinator@test.com',
  role: 'Project Coordinator' as const,
  created_at: '2024-01-01T00:00:00Z',
};

const mockSubContractorUser = {
  id: 'user-3',
  name: 'Sub Contractor',
  email: 'sub@test.com',
  role: 'Sub-Contractor' as const,
  created_at: '2024-01-01T00:00:00Z',
};

const mockClientUser = {
  id: 'user-4',
  name: 'Client',
  email: 'client@test.com',
  role: 'Client' as const,
  created_at: '2024-01-01T00:00:00Z',
};

const renderWithAuth = (user: any) => {
  vi.mocked(AuthContextModule.useAuth).mockReturnValue({
    session: null,
    user,
    authReady: true,
    logout: vi.fn(),
    retryProfileFetch: vi.fn(),
  });

  return render(
    <BrowserRouter>
      <Routes>
        <Route path="/schedules/:job_id" element={<SchedulePage />} />
      </Routes>
    </BrowserRouter>,
    { initialEntries: ['/schedules/job-1'] }
  );
};

describe('SchedulePage - Create Task Feature', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Create Task Button Visibility', () => {
    it('should show "Create Task" button for Main-Contractor', async () => {
      renderWithAuth(mockMainContractorUser);

      await waitFor(() => {
        expect(screen.getByText('Create Task')).toBeInTheDocument();
      });
    });

    it('should not show "Create Task" button for Project Coordinator', async () => {
      renderWithAuth(mockProjectCoordinatorUser);

      await waitFor(() => {
        expect(screen.queryByText('Create Task')).not.toBeInTheDocument();
      });
    });

    it('should not show "Create Task" button for Sub-Contractor', async () => {
      renderWithAuth(mockSubContractorUser);

      await waitFor(() => {
        expect(screen.queryByText('Create Task')).not.toBeInTheDocument();
      });
    });

    it('should not show "Create Task" button for Client', async () => {
      renderWithAuth(mockClientUser);

      await waitFor(() => {
        expect(screen.queryByText('Create Task')).not.toBeInTheDocument();
      });
    });
  });

  describe('Create Task Modal', () => {
    it('should open create modal when "Create Task" button is clicked', async () => {
      renderWithAuth(mockMainContractorUser);

      await waitFor(() => {
        expect(screen.getByText('Create Task')).toBeInTheDocument();
      });

      const createButton = screen.getByText('Create Task');
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(screen.getByText('Create Schedule Item')).toBeInTheDocument();
      });
    });

    it('should have all required fields in create modal', async () => {
      renderWithAuth(mockMainContractorUser);

      await waitFor(() => {
        expect(screen.getByText('Create Task')).toBeInTheDocument();
      });

      const createButton = screen.getByText('Create Task');
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(screen.getByLabelText('Task Name *')).toBeInTheDocument();
        expect(screen.getByLabelText('Description')).toBeInTheDocument();
        expect(screen.getByLabelText('Start Date *')).toBeInTheDocument();
        expect(screen.getByLabelText('End Date *')).toBeInTheDocument();
        expect(screen.getByLabelText('Status *')).toBeInTheDocument();
      });
    });
  });

  describe('Client Update Button Visibility', () => {
    it('should show "Client Update" button for Main-Contractor', async () => {
      renderWithAuth(mockMainContractorUser);

      await waitFor(() => {
        expect(screen.getByText('Client Update')).toBeInTheDocument();
      });
    });

    it('should show "Client Update" button for Project Coordinator', async () => {
      renderWithAuth(mockProjectCoordinatorUser);

      await waitFor(() => {
        expect(screen.getByText('Client Update')).toBeInTheDocument();
      });
    });

    it('should not show "Client Update" button for Sub-Contractor', async () => {
      renderWithAuth(mockSubContractorUser);

      await waitFor(() => {
        expect(screen.queryByText('Client Update')).not.toBeInTheDocument();
      });
    });

    it('should not show "Client Update" button for Client', async () => {
      renderWithAuth(mockClientUser);

      await waitFor(() => {
        expect(screen.queryByText('Client Update')).not.toBeInTheDocument();
      });
    });
  });

  describe('Button Order and Layout', () => {
    it('should display "Create Task" button before "Client Update" for Main-Contractor', async () => {
      renderWithAuth(mockMainContractorUser);

      await waitFor(() => {
        const buttons = screen.getAllByRole('button');
        const createTaskButton = buttons.find(btn => btn.textContent?.includes('Create Task'));
        const clientUpdateButton = buttons.find(btn => btn.textContent?.includes('Client Update'));

        expect(createTaskButton).toBeDefined();
        expect(clientUpdateButton).toBeDefined();

        // Create Task should appear before Client Update in the DOM
        const createTaskIndex = buttons.indexOf(createTaskButton!);
        const clientUpdateIndex = buttons.indexOf(clientUpdateButton!);
        expect(createTaskIndex).toBeLessThan(clientUpdateIndex);
      });
    });
  });

  describe('Role-Based Access Control', () => {
    it('should only allow Main-Contractor to create schedule items', async () => {
      const roles = [
        { user: mockProjectCoordinatorUser, role: 'Project Coordinator' },
        { user: mockSubContractorUser, role: 'Sub-Contractor' },
        { user: mockClientUser, role: 'Client' },
      ];

      for (const { user, role } of roles) {
        const { unmount } = renderWithAuth(user);

        await waitFor(() => {
          expect(screen.queryByText('Create Task')).not.toBeInTheDocument();
        });

        unmount();
      }
    });

    it('should allow Main-Contractor to access create functionality', async () => {
      renderWithAuth(mockMainContractorUser);

      await waitFor(() => {
        const createButton = screen.getByText('Create Task');
        expect(createButton).toBeInTheDocument();
        expect(createButton).not.toBeDisabled();
      });
    });
  });
});
