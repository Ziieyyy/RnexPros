// Feature: rnexpro-completion, Property 17: User Management Access Restriction
// **Validates: Requirements 10.1**

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import * as fc from 'fast-check';
import UserManagementPage from './UserManagementPage';
import * as AuthContext from '@/contexts/AuthContext';

// Mock Supabase
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        order: vi.fn(() => ({
          data: [],
          error: null,
        })),
      })),
    })),
  },
}));

// Mock toast
vi.mock('@/components/ui/use-toast', () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

describe('Property 17: User Management Access Restriction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should restrict access to Main-Contractor role only', () => {
    // Define all possible roles
    const allRoles = ['Main-Contractor', 'Sub-Contractor', 'Project Coordinator', 'Client'];
    
    // Arbitrary for user with any role
    const userArbitrary = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom(...allRoles),
    });

    fc.assert(
      fc.property(userArbitrary, (user) => {
        // Mock useAuth to return the generated user
        vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
          user,
          loading: false,
          signIn: vi.fn(),
          signOut: vi.fn(),
        });

        const { container, unmount } = render(
          <BrowserRouter>
            <UserManagementPage />
          </BrowserRouter>
        );

        try {
          if (user.role === 'Main-Contractor') {
            // Main-Contractor should see the user management interface
            expect(screen.queryByText('Access Denied')).not.toBeInTheDocument();
            expect(screen.getByText('User Management')).toBeInTheDocument();
          } else {
            // All other roles should see access denied message
            expect(screen.getByText('Access Denied')).toBeInTheDocument();
            expect(screen.getByText(/restricted to Main-Contractors only/i)).toBeInTheDocument();
            expect(screen.queryByText('User Management')).not.toBeInTheDocument();
          }
        } finally {
          // Clean up after each render
          unmount();
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should show access denied for null user', () => {
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: null,
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    });

    render(
      <BrowserRouter>
        <UserManagementPage />
      </BrowserRouter>
    );

    expect(screen.getByText('Access Denied')).toBeInTheDocument();
  });
});
