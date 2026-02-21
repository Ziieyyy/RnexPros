import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import TaskDetailModal from './TaskDetailModal';
import * as AuthContextModule from '@/contexts/AuthContext';
import { scheduleItemUtils, ScheduleItem } from '@/lib/supabase-schedule-items';

// Mock the AuthContext
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}));

// Mock the schedule item utils
vi.mock('@/lib/supabase-schedule-items', () => ({
  scheduleItemUtils: {
    createScheduleItem: vi.fn(),
    updateScheduleItem: vi.fn(),
    deleteScheduleItem: vi.fn(),
    getStatusLabel: (status: string) => {
      switch (status) {
        case 'pending': return 'Pending';
        case 'in-progress': return 'In Progress';
        case 'completed': return 'Completed';
        default: return 'Unknown';
      }
    },
    getStatusColor: (status: string) => {
      switch (status) {
        case 'pending': return 'bg-yellow-500 border-yellow-600';
        case 'in-progress': return 'bg-blue-600 border-blue-700';
        case 'completed': return 'bg-green-600 border-green-700';
        default: return 'bg-gray-500 border-gray-600';
      }
    },
  },
  ScheduleItem: {},
  ScheduleItemInput: {},
}));

// Mock toast
vi.mock('@/components/ui/use-toast', () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

const mockTask: ScheduleItem = {
  id: 'task-1',
  job_id: 'job-1',
  name: 'Test Task',
  description: 'Test Description',
  start_date: '2024-01-01',
  end_date: '2024-01-31',
  status: 'in-progress',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
};

const mockMainContractorUser = {
  id: 'user-1',
  name: 'Main Contractor',
  email: 'main@test.com',
  role: 'Main-Contractor' as const,
  created_at: '2024-01-01T00:00:00Z',
};

const mockSubContractorUser = {
  id: 'user-2',
  name: 'Sub Contractor',
  email: 'sub@test.com',
  role: 'Sub-Contractor' as const,
  created_at: '2024-01-01T00:00:00Z',
};

const renderWithAuth = (ui: React.ReactElement, user: any) => {
  vi.mocked(AuthContextModule.useAuth).mockReturnValue({
    session: null,
    user,
    authReady: true,
    logout: vi.fn(),
    retryProfileFetch: vi.fn(),
  });

  return render(
    <BrowserRouter>
      {ui}
    </BrowserRouter>
  );
};

describe('TaskDetailModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('View Mode', () => {
    it('should display task details in view mode', () => {
      renderWithAuth(
        <TaskDetailModal
          isOpen={true}
          onClose={vi.fn()}
          task={mockTask}
          mode="view"
        />,
        mockMainContractorUser
      );

      expect(screen.getByText('Test Task')).toBeInTheDocument();
      expect(screen.getByText('Test Description')).toBeInTheDocument();
      expect(screen.getByText('In Progress')).toBeInTheDocument();
    });

    it('should show close button for Main-Contractor in view mode', () => {
      renderWithAuth(
        <TaskDetailModal
          isOpen={true}
          onClose={vi.fn()}
          task={mockTask}
          mode="view"
        />,
        mockMainContractorUser
      );

      const closeButtons = screen.getAllByText('Close');
      // Should have at least one close button (in footer)
      expect(closeButtons.length).toBeGreaterThan(0);
    });

    it('should show close button for non-Main-Contractor in view mode', () => {
      renderWithAuth(
        <TaskDetailModal
          isOpen={true}
          onClose={vi.fn()}
          task={mockTask}
          mode="view"
        />,
        mockSubContractorUser
      );

      const closeButtons = screen.getAllByText('Close');
      // Should have at least one close button (in footer)
      expect(closeButtons.length).toBeGreaterThan(0);
    });

    it('should not show edit controls in view mode for non-Main-Contractor', () => {
      renderWithAuth(
        <TaskDetailModal
          isOpen={true}
          onClose={vi.fn()}
          task={mockTask}
          mode="view"
        />,
        mockSubContractorUser
      );

      expect(screen.queryByLabelText('Task Name *')).not.toBeInTheDocument();
      expect(screen.queryByText('Save')).not.toBeInTheDocument();
    });
  });

  describe('Create Mode', () => {
    it('should display create form for Main-Contractor', () => {
      renderWithAuth(
        <TaskDetailModal
          isOpen={true}
          onClose={vi.fn()}
          task={null}
          jobId="job-1"
          mode="create"
        />,
        mockMainContractorUser
      );

      expect(screen.getByText('Create Schedule Item')).toBeInTheDocument();
      expect(screen.getByLabelText('Task Name *')).toBeInTheDocument();
      expect(screen.getByLabelText('Description')).toBeInTheDocument();
      expect(screen.getByLabelText('Start Date *')).toBeInTheDocument();
      expect(screen.getByLabelText('End Date *')).toBeInTheDocument();
      expect(screen.getByLabelText('Status *')).toBeInTheDocument();
      expect(screen.getByText('Create')).toBeInTheDocument();
    });

    it('should not show create form for non-Main-Contractor', () => {
      renderWithAuth(
        <TaskDetailModal
          isOpen={true}
          onClose={vi.fn()}
          task={null}
          jobId="job-1"
          mode="create"
        />,
        mockSubContractorUser
      );

      expect(screen.queryByText('Create Schedule Item')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Task Name *')).not.toBeInTheDocument();
    });

    it('should validate required fields on create', async () => {
      renderWithAuth(
        <TaskDetailModal
          isOpen={true}
          onClose={vi.fn()}
          task={null}
          jobId="job-1"
          mode="create"
        />,
        mockMainContractorUser
      );

      const createButton = screen.getByText('Create');
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(screen.getByText('Task name is required')).toBeInTheDocument();
        expect(screen.getByText('Start date is required')).toBeInTheDocument();
        expect(screen.getByText('End date is required')).toBeInTheDocument();
      });
    });

    it('should validate end date is after start date', async () => {
      renderWithAuth(
        <TaskDetailModal
          isOpen={true}
          onClose={vi.fn()}
          task={null}
          jobId="job-1"
          mode="create"
        />,
        mockMainContractorUser
      );

      const nameInput = screen.getByLabelText('Task Name *');
      const startDateInput = screen.getByLabelText('Start Date *');
      const endDateInput = screen.getByLabelText('End Date *');

      fireEvent.change(nameInput, { target: { value: 'New Task' } });
      fireEvent.change(startDateInput, { target: { value: '2024-01-31' } });
      fireEvent.change(endDateInput, { target: { value: '2024-01-01' } });

      const createButton = screen.getByText('Create');
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(screen.getByText('End date must be after start date')).toBeInTheDocument();
      });
    });

    it('should create schedule item with valid data', async () => {
      const mockOnSuccess = vi.fn();
      const mockOnClose = vi.fn();

      vi.mocked(scheduleItemUtils.createScheduleItem).mockResolvedValue(mockTask);

      renderWithAuth(
        <TaskDetailModal
          isOpen={true}
          onClose={mockOnClose}
          task={null}
          jobId="job-1"
          mode="create"
          onSuccess={mockOnSuccess}
        />,
        mockMainContractorUser
      );

      const nameInput = screen.getByLabelText('Task Name *');
      const descriptionInput = screen.getByLabelText('Description');
      const startDateInput = screen.getByLabelText('Start Date *');
      const endDateInput = screen.getByLabelText('End Date *');

      fireEvent.change(nameInput, { target: { value: 'New Task' } });
      fireEvent.change(descriptionInput, { target: { value: 'New Description' } });
      fireEvent.change(startDateInput, { target: { value: '2024-01-01' } });
      fireEvent.change(endDateInput, { target: { value: '2024-01-31' } });

      const createButton = screen.getByText('Create');
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(scheduleItemUtils.createScheduleItem).toHaveBeenCalledWith({
          job_id: 'job-1',
          name: 'New Task',
          description: 'New Description',
          start_date: '2024-01-01',
          end_date: '2024-01-31',
          status: 'pending',
        });
        expect(mockOnSuccess).toHaveBeenCalled();
        expect(mockOnClose).toHaveBeenCalled();
      });
    });
  });

  describe('Edit Mode', () => {
    it('should display edit form for Main-Contractor', () => {
      renderWithAuth(
        <TaskDetailModal
          isOpen={true}
          onClose={vi.fn()}
          task={mockTask}
          mode="edit"
        />,
        mockMainContractorUser
      );

      expect(screen.getByText('Edit Schedule Item')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Test Task')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Test Description')).toBeInTheDocument();
      expect(screen.getByText('Save')).toBeInTheDocument();
      expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    it('should not show edit form for non-Main-Contractor', () => {
      renderWithAuth(
        <TaskDetailModal
          isOpen={true}
          onClose={vi.fn()}
          task={mockTask}
          mode="edit"
        />,
        mockSubContractorUser
      );

      expect(screen.queryByText('Edit Schedule Item')).not.toBeInTheDocument();
      expect(screen.queryByText('Save')).not.toBeInTheDocument();
    });

    it('should update schedule item with valid data', async () => {
      const mockOnSuccess = vi.fn();
      const mockOnClose = vi.fn();

      vi.mocked(scheduleItemUtils.updateScheduleItem).mockResolvedValue(mockTask);

      renderWithAuth(
        <TaskDetailModal
          isOpen={true}
          onClose={mockOnClose}
          task={mockTask}
          mode="edit"
          onSuccess={mockOnSuccess}
        />,
        mockMainContractorUser
      );

      const nameInput = screen.getByLabelText('Task Name *');
      fireEvent.change(nameInput, { target: { value: 'Updated Task' } });

      const saveButton = screen.getByText('Save');
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(scheduleItemUtils.updateScheduleItem).toHaveBeenCalledWith(
          'task-1',
          expect.objectContaining({
            name: 'Updated Task',
          })
        );
        expect(mockOnSuccess).toHaveBeenCalled();
        expect(mockOnClose).toHaveBeenCalled();
      });
    });

    it('should delete schedule item with confirmation', async () => {
      const mockOnSuccess = vi.fn();
      const mockOnClose = vi.fn();

      // Mock window.confirm
      vi.stubGlobal('confirm', vi.fn(() => true));

      vi.mocked(scheduleItemUtils.deleteScheduleItem).mockResolvedValue(undefined);

      renderWithAuth(
        <TaskDetailModal
          isOpen={true}
          onClose={mockOnClose}
          task={mockTask}
          mode="edit"
          onSuccess={mockOnSuccess}
        />,
        mockMainContractorUser
      );

      const deleteButton = screen.getByText('Delete');
      fireEvent.click(deleteButton);

      await waitFor(() => {
        expect(window.confirm).toHaveBeenCalledWith('Are you sure you want to delete this schedule item?');
        expect(scheduleItemUtils.deleteScheduleItem).toHaveBeenCalledWith('task-1');
        expect(mockOnSuccess).toHaveBeenCalled();
        expect(mockOnClose).toHaveBeenCalled();
      });

      vi.unstubAllGlobals();
    });

    it('should not delete schedule item if confirmation is cancelled', async () => {
      // Mock window.confirm to return false
      vi.stubGlobal('confirm', vi.fn(() => false));

      renderWithAuth(
        <TaskDetailModal
          isOpen={true}
          onClose={vi.fn()}
          task={mockTask}
          mode="edit"
        />,
        mockMainContractorUser
      );

      const deleteButton = screen.getByText('Delete');
      fireEvent.click(deleteButton);

      await waitFor(() => {
        expect(window.confirm).toHaveBeenCalled();
        expect(scheduleItemUtils.deleteScheduleItem).not.toHaveBeenCalled();
      });

      vi.unstubAllGlobals();
    });
  });

  describe('Role-Based Access', () => {
    it('should restrict create mode to Main-Contractor only', () => {
      const roles = ['Sub-Contractor', 'Project Coordinator', 'Client'];

      roles.forEach((role) => {
        const { unmount } = renderWithAuth(
          <TaskDetailModal
            isOpen={true}
            onClose={vi.fn()}
            task={null}
            jobId="job-1"
            mode="create"
          />,
          { ...mockSubContractorUser, role }
        );

        expect(screen.queryByText('Create Schedule Item')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Task Name *')).not.toBeInTheDocument();

        unmount();
      });
    });

    it('should restrict edit mode to Main-Contractor only', () => {
      const roles = ['Sub-Contractor', 'Project Coordinator', 'Client'];

      roles.forEach((role) => {
        const { unmount } = renderWithAuth(
          <TaskDetailModal
            isOpen={true}
            onClose={vi.fn()}
            task={mockTask}
            mode="edit"
          />,
          { ...mockSubContractorUser, role }
        );

        expect(screen.queryByText('Edit Schedule Item')).not.toBeInTheDocument();
        expect(screen.queryByText('Save')).not.toBeInTheDocument();

        unmount();
      });
    });
  });
});
