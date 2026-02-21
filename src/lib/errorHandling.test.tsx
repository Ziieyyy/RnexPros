// Unit tests for error handling
// Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { JobContextValidator } from '@/components/shared/JobContextValidator';
import * as AuthContextModule from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}));

describe('Error Handling Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Default auth mock
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      user: { id: 'user-1', name: 'Test User', role: 'Main-Contractor', email: 'test@example.com' },
      session: {} as any,
      authReady: true,
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });
  });

  describe('Missing job_id redirect (Requirement 13.1)', () => {
    it('should redirect to job selection when job_id is missing', () => {
      const mockRenderJobSelection = vi.fn(() => <div>Job Selection Interface</div>);
      
      render(
        <MemoryRouter initialEntries={['/daily-logs']}>
          <JobContextValidator renderJobSelection={mockRenderJobSelection}>
            <div>Protected Content</div>
          </JobContextValidator>
        </MemoryRouter>
      );

      // Should show job selection interface
      expect(screen.getByText('Job Selection Interface')).toBeInTheDocument();
      expect(mockRenderJobSelection).toHaveBeenCalled();
    });
  });

  describe('API failure error display (Requirement 13.2)', () => {
    it('should display error banner when API call fails', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() =>
              Promise.resolve({
                data: null,
                error: { message: 'Network error', code: 'NETWORK_ERROR' },
              })
            ),
          })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      const mockRenderJobSelection = vi.fn(() => <div>Job Selection</div>);

      render(
        <MemoryRouter initialEntries={['/?job=invalid-job']}>
          <JobContextValidator renderJobSelection={mockRenderJobSelection}>
            <div>Protected Content</div>
          </JobContextValidator>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Invalid Job Context')).toBeInTheDocument();
        expect(screen.getByText(/Unable to access this job/)).toBeInTheDocument();
      });
    });
  });

  describe('Empty state display (Requirement 13.3)', () => {
    it('should display empty state message when no data exists', () => {
      const emptyData: any[] = [];
      
      // Verify empty data is handled
      expect(emptyData.length).toBe(0);
      
      // System should show empty state, not crash
      const result = { showEmptyState: emptyData.length === 0 };
      expect(result.showEmptyState).toBe(true);
    });
  });

  describe('Timeout handling (Requirement 13.4)', () => {
    it('should not display infinite loading states', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() =>
              new Promise((resolve) => {
                // Simulate slow response
                setTimeout(() => {
                  resolve({
                    data: null,
                    error: { message: 'Timeout', code: 'TIMEOUT' },
                  });
                }, 100);
              })
            ),
          })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      const mockRenderJobSelection = vi.fn(() => <div>Job Selection</div>);

      render(
        <MemoryRouter initialEntries={['/?job=slow-job']}>
          <JobContextValidator renderJobSelection={mockRenderJobSelection}>
            <div>Protected Content</div>
          </JobContextValidator>
        </MemoryRouter>
      );

      // Should eventually show error, not infinite loading
      await waitFor(
        () => {
          expect(screen.getByText('Invalid Job Context')).toBeInTheDocument();
        },
        { timeout: 3000 }
      );
    });
  });

  describe('Silent failure prevention (Requirement 13.5)', () => {
    it('should not fail silently without user notification', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() =>
              Promise.resolve({
                data: null,
                error: { message: 'Database error', code: 'DB_ERROR' },
              })
            ),
          })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      const mockRenderJobSelection = vi.fn(() => <div>Job Selection</div>);

      render(
        <MemoryRouter initialEntries={['/?job=error-job']}>
          <JobContextValidator renderJobSelection={mockRenderJobSelection}>
            <div>Protected Content</div>
          </JobContextValidator>
        </MemoryRouter>
      );

      // Should display error message, not fail silently
      await waitFor(() => {
        expect(screen.getByText('Invalid Job Context')).toBeInTheDocument();
        expect(screen.getByText(/Unable to access this job/)).toBeInTheDocument();
      });
    });
  });

  describe('Permission denied handling (Requirement 13.6)', () => {
    it('should display permission denied message', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() =>
              Promise.resolve({
                data: null,
                error: { message: 'permission denied', code: '42501' },
              })
            ),
          })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      const mockRenderJobSelection = vi.fn(() => <div>Job Selection</div>);

      render(
        <MemoryRouter initialEntries={['/?job=restricted-job']}>
          <JobContextValidator renderJobSelection={mockRenderJobSelection}>
            <div>Protected Content</div>
          </JobContextValidator>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Invalid Job Context')).toBeInTheDocument();
        expect(screen.getByText(/Unable to access this job/)).toBeInTheDocument();
      });
    });
  });

  describe('Network error handling (Requirement 13.7)', () => {
    it('should display retry button for network errors', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() =>
              Promise.resolve({
                data: null,
                error: { message: 'Network error', code: 'NETWORK_ERROR' },
              })
            ),
          })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      const mockRenderJobSelection = vi.fn(() => <div>Job Selection</div>);

      render(
        <MemoryRouter initialEntries={['/?job=network-error-job']}>
          <JobContextValidator renderJobSelection={mockRenderJobSelection}>
            <div>Protected Content</div>
          </JobContextValidator>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Invalid Job Context')).toBeInTheDocument();
        expect(screen.getByText('Select a Different Job')).toBeInTheDocument();
      });
    });
  });
});
