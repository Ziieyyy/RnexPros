import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext';
import { supabase } from '@/lib/supabase';
import type { Session, User as SupabaseUser, AuthChangeEvent } from '@supabase/supabase-js';

// Mock Supabase
vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(),
      signOut: vi.fn(),
    },
    from: vi.fn(),
  },
}));

describe('AuthContext', () => {
  let mockSubscription: { unsubscribe: vi.Mock };
  let authStateChangeCallback: (event: AuthChangeEvent, session: Session | null) => void;

  beforeEach(() => {
    vi.clearAllMocks();
    
    mockSubscription = {
      unsubscribe: vi.fn(),
    };

    // Setup default mock for onAuthStateChange
    vi.mocked(supabase.auth.onAuthStateChange).mockImplementation((callback) => {
      authStateChangeCallback = callback;
      return {
        data: { subscription: mockSubscription },
      };
    });
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  const createMockSession = (userId: string = 'test-user-id'): Session => ({
    access_token: 'mock-token',
    refresh_token: 'mock-refresh-token',
    expires_in: 3600,
    expires_at: Date.now() / 1000 + 3600,
    token_type: 'bearer',
    user: {
      id: userId,
      email: 'test@example.com',
      app_metadata: {},
      user_metadata: { full_name: 'Test User', role: 'Sub-Contractor' },
      aud: 'authenticated',
      created_at: new Date().toISOString(),
    } as SupabaseUser,
  });

  const createMockProfile = (userId: string = 'test-user-id') => ({
    id: userId,
    name: 'Test User',
    role: 'Sub-Contractor',
    group_id: 'test-group-id',
  });

  describe('Initialization', () => {
    it('should initialize with no session', async () => {
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: null },
        error: null,
      });

      const { result } = renderHook(() => useAuth(), {
        wrapper: AuthProvider,
      });

      await waitFor(() => {
        expect(result.current.authReady).toBe(true);
      });

      expect(result.current.session).toBeNull();
      expect(result.current.user).toBeNull();
    });

    it('should initialize with existing session and fetch profile', async () => {
      const mockSession = createMockSession();
      const mockProfile = createMockProfile();

      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: mockSession },
        error: null,
      });

      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: mockProfile,
              error: null,
            }),
          }),
        }),
      } as any);

      const { result } = renderHook(() => useAuth(), {
        wrapper: AuthProvider,
      });

      await waitFor(() => {
        expect(result.current.authReady).toBe(true);
      });

      expect(result.current.session).toEqual(mockSession);
      expect(result.current.user).toEqual({
        ...mockProfile,
        email: mockSession.user.email,
      });
    });

    it('should handle profile fetch failure during initialization', async () => {
      const mockSession = createMockSession();

      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: mockSession },
        error: null,
      });

      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: null,
              error: { message: 'Profile not found' },
            }),
          }),
        }),
      } as any);

      const { result } = renderHook(() => useAuth(), {
        wrapper: AuthProvider,
      });

      await waitFor(() => {
        expect(result.current.authReady).toBe(true);
      });

      expect(result.current.session).toEqual(mockSession);
      expect(result.current.user).toBeNull();
    });
  });

  describe('Profile Fetch Optimization', () => {
    it('should skip profile refetch on TOKEN_REFRESHED when user unchanged', async () => {
      const mockSession = createMockSession();
      const mockProfile = createMockProfile();

      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: mockSession },
        error: null,
      });

      const selectMock = vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: mockProfile,
            error: null,
          }),
        }),
      });

      vi.mocked(supabase.from).mockReturnValue({
        select: selectMock,
      } as any);

      const { result } = renderHook(() => useAuth(), {
        wrapper: AuthProvider,
      });

      await waitFor(() => {
        expect(result.current.authReady).toBe(true);
        expect(result.current.user).not.toBeNull();
      });

      // Clear the mock call count from initialization
      selectMock.mockClear();

      // Trigger TOKEN_REFRESHED event with same user
      await act(async () => {
        authStateChangeCallback('TOKEN_REFRESHED', mockSession);
        // Wait for any async operations
        await new Promise(resolve => setTimeout(resolve, 50));
      });

      // Profile should NOT be refetched
      expect(selectMock).not.toHaveBeenCalled();
      expect(result.current.user).toEqual({
        ...mockProfile,
        email: mockSession.user.email,
      });
    });

    it('should fetch profile on SIGNED_IN event even if user unchanged', async () => {
      const mockSession = createMockSession();
      const mockProfile = createMockProfile();

      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: mockSession },
        error: null,
      });

      const selectMock = vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: mockProfile,
            error: null,
          }),
        }),
      });

      vi.mocked(supabase.from).mockReturnValue({
        select: selectMock,
      } as any);

      const { result } = renderHook(() => useAuth(), {
        wrapper: AuthProvider,
      });

      await waitFor(() => {
        expect(result.current.authReady).toBe(true);
      });

      // Clear the mock call count from initialization
      selectMock.mockClear();

      // Trigger SIGNED_IN event with same user
      act(() => {
        authStateChangeCallback('SIGNED_IN', mockSession);
      });

      await waitFor(() => {
        expect(selectMock).toHaveBeenCalled();
      });
    });

    it('should fetch profile when user changes', async () => {
      const mockSession1 = createMockSession('user-1');
      const mockProfile1 = createMockProfile('user-1');

      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: mockSession1 },
        error: null,
      });

      const selectMock = vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: mockProfile1,
            error: null,
          }),
        }),
      });

      vi.mocked(supabase.from).mockReturnValue({
        select: selectMock,
      } as any);

      const { result } = renderHook(() => useAuth(), {
        wrapper: AuthProvider,
      });

      await waitFor(() => {
        expect(result.current.authReady).toBe(true);
      });

      // Clear the mock call count from initialization
      selectMock.mockClear();

      // Change to a different user
      const mockSession2 = createMockSession('user-2');
      const mockProfile2 = createMockProfile('user-2');

      selectMock.mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: mockProfile2,
            error: null,
          }),
        }),
      });

      act(() => {
        authStateChangeCallback('SIGNED_IN', mockSession2);
      });

      await waitFor(() => {
        expect(result.current.user?.id).toBe('user-2');
      });

      expect(selectMock).toHaveBeenCalled();
    });
  });

  describe('Retry Profile Fetch', () => {
    it('should retry profile fetch when called', async () => {
      const mockSession = createMockSession();
      const mockProfile = createMockProfile();

      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: mockSession },
        error: null,
      });

      // First call fails
      const selectMock = vi.fn()
        .mockReturnValueOnce({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: null,
              error: { message: 'Network error' },
            }),
          }),
        })
        // Second call (retry) succeeds
        .mockReturnValueOnce({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: mockProfile,
              error: null,
            }),
          }),
        });

      vi.mocked(supabase.from).mockReturnValue({
        select: selectMock,
      } as any);

      const { result } = renderHook(() => useAuth(), {
        wrapper: AuthProvider,
      });

      await waitFor(() => {
        expect(result.current.authReady).toBe(true);
      });

      expect(result.current.user).toBeNull();

      // Retry profile fetch
      await act(async () => {
        await result.current.retryProfileFetch();
      });

      await waitFor(() => {
        expect(result.current.user).toEqual({
          ...mockProfile,
          email: mockSession.user.email,
        });
      });
    });

    it('should not retry if no session exists', async () => {
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: null },
        error: null,
      });

      const { result } = renderHook(() => useAuth(), {
        wrapper: AuthProvider,
      });

      await waitFor(() => {
        expect(result.current.authReady).toBe(true);
      });

      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      await act(async () => {
        await result.current.retryProfileFetch();
      });

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Cannot retry profile fetch: no active session'
      );

      consoleErrorSpy.mockRestore();
    });
  });

  describe('Logout', () => {
    it('should clear session and user on logout', async () => {
      const mockSession = createMockSession();
      const mockProfile = createMockProfile();

      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: mockSession },
        error: null,
      });

      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: mockProfile,
              error: null,
            }),
          }),
        }),
      } as any);

      vi.mocked(supabase.auth.signOut).mockResolvedValue({ error: null });

      const { result } = renderHook(() => useAuth(), {
        wrapper: AuthProvider,
      });

      await waitFor(() => {
        expect(result.current.authReady).toBe(true);
      });

      expect(result.current.user).not.toBeNull();

      await act(async () => {
        await result.current.logout();
      });

      expect(result.current.session).toBeNull();
      expect(result.current.user).toBeNull();
      expect(supabase.auth.signOut).toHaveBeenCalled();
    });
  });

  describe('Profile Creation', () => {
    it('should create profile if missing', async () => {
      const mockSession = createMockSession();
      const mockProfile = createMockProfile();

      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: mockSession },
        error: null,
      });

      const insertMock = vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: mockProfile,
            error: null,
          }),
        }),
      });

      const selectMock = vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: null,
            error: null, // Profile doesn't exist
          }),
        }),
      });

      vi.mocked(supabase.from).mockReturnValue({
        select: selectMock,
        insert: insertMock,
      } as any);

      const { result } = renderHook(() => useAuth(), {
        wrapper: AuthProvider,
      });

      await waitFor(() => {
        expect(result.current.authReady).toBe(true);
      });

      expect(insertMock).toHaveBeenCalledWith({
        id: mockSession.user.id,
        name: 'Test User',
        role: 'Sub-Contractor',
      });

      expect(result.current.user).toEqual({
        ...mockProfile,
        email: mockSession.user.email,
      });
    });
  });

  describe('Duplicate Listener Prevention', () => {
    it('should unsubscribe on unmount', async () => {
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: null },
        error: null,
      });

      const { unmount } = renderHook(() => useAuth(), {
        wrapper: AuthProvider,
      });

      await waitFor(() => {
        expect(supabase.auth.onAuthStateChange).toHaveBeenCalled();
      });

      unmount();

      expect(mockSubscription.unsubscribe).toHaveBeenCalled();
    });
  });
});
