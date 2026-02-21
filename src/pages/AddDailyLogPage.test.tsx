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

describe('AddDailyLogPage - Log Creation Form Validation', () => {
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

  it('should require work done field for Sub-Contractor', async () => {
    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Find and click submit button
    const submitButton = screen.getByRole('button', { name: /Submit Site Report/i });
    fireEvent.click(submitButton);

    // Should show validation error
    await waitFor(() => {
      expect(screen.getByText('Work Done is required.')).toBeInTheDocument();
    });
  });

  it('should require summary field for Project Coordinator', async () => {
    renderWithRouter('job-123', 'Project Coordinator');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Find and click submit button
    const submitButton = screen.getByRole('button', { name: /Publish Client Update/i });
    fireEvent.click(submitButton);

    // Should show validation error
    await waitFor(() => {
      expect(screen.getByText('Summary is required.')).toBeInTheDocument();
    });
  });

  it('should require date field', async () => {
    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Clear the date field
    const dateInput = screen.getByLabelText('Date') as HTMLInputElement;
    fireEvent.change(dateInput, { target: { value: '' } });

    // Find and click submit button
    const submitButton = screen.getByRole('button', { name: /Submit Site Report/i });
    fireEvent.click(submitButton);

    // Should show validation error
    await waitFor(() => {
      expect(screen.getByText('Date is required')).toBeInTheDocument();
    });
  });

  it('should block Main-Contractor from creating logs', async () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: 'user-1',
        name: 'Main Contractor',
        role: 'Main-Contractor',
        email: 'main@example.com',
      },
      session: { access_token: 'token' } as any,
      authReady: true,
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/jobs/job-123/logs/add']}>
        <Routes>
          <Route path="/jobs/:jobId/logs/add" element={<AddDailyLogPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/jobs/job-123', { replace: true });
    });
  });

  it('should redirect when job_id is missing', async () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: 'user-1',
        name: 'Test User',
        role: 'Sub-Contractor',
        email: 'test@example.com',
      },
      session: { access_token: 'token' } as any,
      authReady: true,
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/jobs/undefined/logs/add']}>
        <Routes>
          <Route path="/jobs/:jobId/logs/add" element={<AddDailyLogPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/daily-logs', { replace: true });
    });
  });
});

describe('AddDailyLogPage - Photo Upload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockClear();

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

  it('should allow photo selection up to 10 photos', async () => {
    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Find the hidden file input
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).toBeInTheDocument();

    // Create mock files
    const files = Array.from({ length: 5 }, (_, i) => 
      new File(['photo'], `photo${i}.jpg`, { type: 'image/jpeg' })
    );

    // Simulate file selection
    Object.defineProperty(fileInput, 'files', {
      value: files,
      writable: false,
    });
    fireEvent.change(fileInput);

    // Should show photo count
    await waitFor(() => {
      expect(screen.getByText('5 / 10 photos selected')).toBeInTheDocument();
    });
  });

  it('should disable photo upload when 10 photos are selected', async () => {
    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    
    // Create 10 mock files
    const files = Array.from({ length: 10 }, (_, i) => 
      new File(['photo'], `photo${i}.jpg`, { type: 'image/jpeg' })
    );

    Object.defineProperty(fileInput, 'files', {
      value: files,
      writable: false,
    });
    fireEvent.change(fileInput);

    await waitFor(() => {
      expect(screen.getByText('10 / 10 photos selected')).toBeInTheDocument();
    });

    // Upload button should be disabled
    const uploadButton = screen.getByRole('button', { name: /Maximum Reached/i });
    expect(uploadButton).toBeDisabled();
  });

  it('should upload photos to Supabase Storage on form submit', async () => {
    const mockUpload = vi.fn().mockResolvedValue({
      data: { path: 'daily-logs/test.jpg' },
      error: null,
    });

    const mockGetPublicUrl = vi.fn().mockReturnValue({
      data: { publicUrl: 'https://example.com/test.jpg' },
    });

    vi.mocked(supabase.storage.from).mockReturnValue({
      upload: mockUpload,
      getPublicUrl: mockGetPublicUrl,
    } as any);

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
      if (table === 'log_attachments') {
        return {
          insert: vi.fn().mockResolvedValue({
            data: null,
            error: null,
          }),
        } as any;
      }
      return {} as any;
    });

    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Fill in required fields
    const workDoneTextarea = screen.getByPlaceholderText(/Installed electrical wiring/i);
    fireEvent.change(workDoneTextarea, { target: { value: 'Completed foundation work' } });

    // Add a photo
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['photo'], 'photo.jpg', { type: 'image/jpeg' });
    Object.defineProperty(fileInput, 'files', {
      value: [file],
      writable: false,
    });
    fireEvent.change(fileInput);

    // Submit form
    const submitButton = screen.getByRole('button', { name: /Submit Site Report/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockInsert).toHaveBeenCalled();
    });

    // Verify photo upload was attempted
    await waitFor(() => {
      expect(mockUpload).toHaveBeenCalled();
    }, { timeout: 3000 });
  });
});

describe('AddDailyLogPage - Role-Based Log Type Assignment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockClear();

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
  });

  it('should set log_type to subcon_log for Sub-Contractor', async () => {
    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Fill in required fields
    const workDoneTextarea = screen.getByPlaceholderText(/Installed electrical wiring/i);
    fireEvent.change(workDoneTextarea, { target: { value: 'Completed foundation work' } });

    // Submit form
    const submitButton = screen.getByRole('button', { name: /Submit Site Report/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      const insertCall = vi.mocked(supabase.from).mock.results.find(
        (result: any) => result.value?.insert
      );
      expect(insertCall).toBeDefined();
    });

    // Verify log_type was set correctly
    const dailyLogsFrom = vi.mocked(supabase.from).mock.results.find(
      (result: any) => result.value?.insert
    );
    expect(dailyLogsFrom?.value.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        log_type: 'subcon_log',
      })
    );
  });

  it('should set log_type to client_log for Project Coordinator', async () => {
    renderWithRouter('job-123', 'Project Coordinator');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Fill in required fields
    const summaryTextarea = screen.getByPlaceholderText(/The project is progressing/i);
    fireEvent.change(summaryTextarea, { target: { value: 'Project on track' } });

    // Submit form
    const submitButton = screen.getByRole('button', { name: /Publish Client Update/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      const insertCall = vi.mocked(supabase.from).mock.results.find(
        (result: any) => result.value?.insert
      );
      expect(insertCall).toBeDefined();
    });

    // Verify log_type was set correctly
    const dailyLogsFrom = vi.mocked(supabase.from).mock.results.find(
      (result: any) => result.value?.insert
    );
    expect(dailyLogsFrom?.value.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        log_type: 'client_log',
      })
    );
  });
});

describe('AddDailyLogPage - File Description UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockClear();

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

  it('should display description input fields for each uploaded photo', async () => {
    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Add photos
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const files = [
      new File(['photo1'], 'photo1.jpg', { type: 'image/jpeg' }),
      new File(['photo2'], 'photo2.jpg', { type: 'image/jpeg' }),
    ];
    
    Object.defineProperty(fileInput, 'files', {
      value: files,
      writable: false,
    });
    fireEvent.change(fileInput);

    // Should show description inputs for each photo
    await waitFor(() => {
      const descriptionInputs = screen.getAllByPlaceholderText(/Describe what this photo shows/i);
      expect(descriptionInputs).toHaveLength(2);
    });
  });

  it('should allow entering descriptions for photos', async () => {
    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Add a photo
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['photo'], 'photo.jpg', { type: 'image/jpeg' });
    Object.defineProperty(fileInput, 'files', {
      value: [file],
      writable: false,
    });
    fireEvent.change(fileInput);

    // Enter description
    await waitFor(() => {
      const descriptionInput = screen.getByPlaceholderText(/Describe what this photo shows/i);
      fireEvent.change(descriptionInput, { target: { value: 'Foundation excavation complete' } });
      expect(descriptionInput).toHaveValue('Foundation excavation complete');
    });
  });

  it('should create file descriptions when uploading photos with descriptions', async () => {
    const mockUpload = vi.fn().mockResolvedValue({
      data: { path: 'daily-logs/test.jpg' },
      error: null,
    });

    const mockGetPublicUrl = vi.fn().mockReturnValue({
      data: { publicUrl: 'https://example.com/test.jpg' },
    });

    vi.mocked(supabase.storage.from).mockReturnValue({
      upload: mockUpload,
      getPublicUrl: mockGetPublicUrl,
    } as any);

    const mockLogInsert = vi.fn().mockResolvedValue({
      data: { id: 'log-123' },
      error: null,
    });

    const mockDescInsert = vi.fn().mockResolvedValue({
      data: { id: 'desc-123' },
      error: null,
    });

    const mockAttachmentInsert = vi.fn().mockResolvedValue({
      data: null,
      error: null,
    });

    const mockSelect = vi.fn().mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: { id: 'log-123' },
        error: null,
      }),
    });

    const mockDescSelect = vi.fn().mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: { id: 'desc-123' },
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
          insert: mockLogInsert,
          select: mockSelect,
        } as any;
      }
      if (table === 'file_descriptions') {
        return {
          insert: mockDescInsert,
          select: mockDescSelect,
        } as any;
      }
      if (table === 'log_attachments') {
        return {
          insert: mockAttachmentInsert,
        } as any;
      }
      return {} as any;
    });

    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Fill in required fields
    const workDoneTextarea = screen.getByPlaceholderText(/Installed electrical wiring/i);
    fireEvent.change(workDoneTextarea, { target: { value: 'Completed foundation work' } });

    // Add a photo with description
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['photo'], 'photo.jpg', { type: 'image/jpeg' });
    Object.defineProperty(fileInput, 'files', {
      value: [file],
      writable: false,
    });
    fireEvent.change(fileInput);

    // Enter description
    await waitFor(() => {
      const descriptionInput = screen.getByPlaceholderText(/Describe what this photo shows/i);
      fireEvent.change(descriptionInput, { target: { value: 'Foundation excavation complete' } });
    });

    // Submit form
    const submitButton = screen.getByRole('button', { name: /Submit Site Report/i });
    fireEvent.click(submitButton);

    // Verify file description was created
    await waitFor(() => {
      expect(mockDescInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          description: 'Foundation excavation complete',
          category: 'photo',
        })
      );
    }, { timeout: 3000 });

    // Verify attachment was linked to description
    await waitFor(() => {
      expect(mockAttachmentInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          file_description_id: 'desc-123',
        })
      );
    }, { timeout: 3000 });
  });

  it('should remove description when photo is removed', async () => {
    renderWithRouter('job-123', 'Sub-Contractor');

    await waitFor(() => {
      expect(screen.getByText('Test Job')).toBeInTheDocument();
    });

    // Add a photo
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['photo'], 'photo.jpg', { type: 'image/jpeg' });
    Object.defineProperty(fileInput, 'files', {
      value: [file],
      writable: false,
    });
    fireEvent.change(fileInput);

    // Enter description
    await waitFor(() => {
      const descriptionInput = screen.getByPlaceholderText(/Describe what this photo shows/i);
      fireEvent.change(descriptionInput, { target: { value: 'Test description' } });
    });

    // Remove the photo
    const removeButton = screen.getByRole('button', { name: '' }); // X button has no accessible name
    fireEvent.click(removeButton);

    // Description input should be removed
    await waitFor(() => {
      expect(screen.queryByPlaceholderText(/Describe what this photo shows/i)).not.toBeInTheDocument();
    });
  });
});
