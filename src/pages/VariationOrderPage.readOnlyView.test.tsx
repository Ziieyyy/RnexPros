import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import VariationOrderPage from './VariationOrderPage';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { supabaseUtils } from '@/lib/supabase-utils';

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/lib/supabase');
vi.mock('@/lib/supabase-utils');

const mockUseAuth = useAuth as ReturnType<typeof vi.fn>;
const mockSupabase = supabase as any;
const mockSupabaseUtils = supabaseUtils as any;

describe('VariationOrderPage - Read-Only View for Sub-Contractors and Project Coordinators', () => {
  const mockVariationOrders = [
    {
      id: 'vo-1',
      job_id: 'job-1',
      title: 'Additional Foundation Work',
      description: 'Extra foundation work required due to soil conditions',
      requested_by: 'user-1',
      reviewed_by: null,
      status: 'pending' as const,
      amount: 15000,
      review_comment: null,
      created_at: '2024-01-15T10:00:00Z',
      updated_at: '2024-01-15T10:00:00Z',
      job: {
        title: 'Construction Project A',
        client: 'Client A',
      },
      requested_by_user: {
        name: 'John Contractor',
        role: 'Main-Contractor',
      },
      reviewed_by_user: null,
    },
    {
      id: 'vo-2',
      job_id: 'job-1',
      title: 'Electrical Upgrade',
      description: 'Upgrade electrical system to meet new requirements',
      requested_by: 'user-1',
      reviewed_by: 'user-2',
      status: 'accepted' as const,
      amount: 8500,
      review_comment: 'Approved for necessary upgrades',
      created_at: '2024-01-10T10:00:00Z',
      updated_at: '2024-01-12T14:30:00Z',
      job: {
        title: 'Construction Project A',
        client: 'Client A',
      },
      requested_by_user: {
        name: 'John Contractor',
        role: 'Main-Contractor',
      },
      reviewed_by_user: {
        name: 'Jane Client',
        role: 'Client',
      },
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock supabaseUtils
    mockSupabaseUtils.fetchVariationOrders = vi.fn().mockResolvedValue(mockVariationOrders);
    
    // Mock supabase for job validation
    mockSupabase.from = vi.fn((table: string) => {
      if (table === 'jobs') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: vi.fn(() => Promise.resolve({
                data: { id: 'job-1', title: 'Test Job' },
                error: null,
              })),
            })),
          })),
        };
      }
      return {
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: [], error: null })),
        })),
      };
    });
  });

  it('should display variation orders without action buttons for Sub-Contractors', async () => {
    // Mock Sub-Contractor user
    mockUseAuth.mockReturnValue({
      user: {
        id: 'user-3',
        name: 'Bob SubContractor',
        email: 'bob@example.com',
        role: 'Sub-Contractor',
      },
      session: { user: { id: 'user-3' } },
      authReady: true,
    });

    render(
      <MemoryRouter initialEntries={['/variation-orders?job=job-1']}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Wait for variation orders to load
    await waitFor(() => {
      expect(screen.getByText('Additional Foundation Work')).toBeInTheDocument();
    });

    // Verify variation orders are displayed
    expect(screen.getByText('Additional Foundation Work')).toBeInTheDocument();
    expect(screen.getByText('Electrical Upgrade')).toBeInTheDocument();

    // Verify status badges are displayed
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.getByText('Accepted')).toBeInTheDocument();

    // Verify review information is displayed
    expect(screen.getByText('Jane Client')).toBeInTheDocument();
    expect(screen.getByText('Approved for necessary upgrades')).toBeInTheDocument();

    // Verify NO action buttons are present (Accept, Decline, Edit, Delete)
    expect(screen.queryByRole('button', { name: /accept/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /decline/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /edit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();

    // Verify "New Order" button is NOT present
    expect(screen.queryByRole('button', { name: /new order/i })).not.toBeInTheDocument();

    // Verify read-only description is shown
    expect(screen.getByText('View project variation orders and their status')).toBeInTheDocument();
  });

  it('should display variation orders without action buttons for Project Coordinators', async () => {
    // Mock Project Coordinator user
    mockUseAuth.mockReturnValue({
      user: {
        id: 'user-4',
        name: 'Alice Coordinator',
        email: 'alice@example.com',
        role: 'Project Coordinator',
      },
      session: { user: { id: 'user-4' } },
      authReady: true,
    });

    render(
      <MemoryRouter initialEntries={['/variation-orders?job=job-1']}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Wait for variation orders to load
    await waitFor(() => {
      expect(screen.getByText('Additional Foundation Work')).toBeInTheDocument();
    });

    // Verify variation orders are displayed
    expect(screen.getByText('Additional Foundation Work')).toBeInTheDocument();
    expect(screen.getByText('Electrical Upgrade')).toBeInTheDocument();

    // Verify status badges are displayed
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.getByText('Accepted')).toBeInTheDocument();

    // Verify review information is displayed
    expect(screen.getByText('Jane Client')).toBeInTheDocument();
    expect(screen.getByText('Approved for necessary upgrades')).toBeInTheDocument();

    // Verify NO action buttons are present (Accept, Decline, Edit, Delete)
    expect(screen.queryByRole('button', { name: /accept/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /decline/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /edit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();

    // Verify "New Order" button is NOT present
    expect(screen.queryByRole('button', { name: /new order/i })).not.toBeInTheDocument();

    // Verify read-only description is shown
    expect(screen.getByText('View project variation orders and their status')).toBeInTheDocument();
  });

  it('should display all variation order details in read-only view', async () => {
    // Mock Sub-Contractor user
    mockUseAuth.mockReturnValue({
      user: {
        id: 'user-3',
        name: 'Bob SubContractor',
        email: 'bob@example.com',
        role: 'Sub-Contractor',
      },
      session: { user: { id: 'user-3' } },
      authReady: true,
    });

    render(
      <MemoryRouter initialEntries={['/variation-orders?job=job-1']}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Wait for variation orders to load
    await waitFor(() => {
      expect(screen.getByText('Additional Foundation Work')).toBeInTheDocument();
    });

    // Verify all details are displayed for pending VO
    expect(screen.getByText('Additional Foundation Work')).toBeInTheDocument();
    expect(screen.getByText('Extra foundation work required due to soil conditions')).toBeInTheDocument();
    expect(screen.getByText('$15,000')).toBeInTheDocument();
    expect(screen.getAllByText('John Contractor').length).toBeGreaterThan(0);
    expect(screen.getByText('Pending')).toBeInTheDocument();

    // Verify all details are displayed for accepted VO
    expect(screen.getByText('Electrical Upgrade')).toBeInTheDocument();
    expect(screen.getByText('Upgrade electrical system to meet new requirements')).toBeInTheDocument();
    expect(screen.getByText('$8,500')).toBeInTheDocument();
    expect(screen.getByText('Jane Client')).toBeInTheDocument();
    expect(screen.getByText('Accepted')).toBeInTheDocument();
    expect(screen.getByText('Approved for necessary upgrades')).toBeInTheDocument();
  });

  it('should allow Main-Contractors to see action buttons (not read-only)', async () => {
    // Mock Main-Contractor user
    mockUseAuth.mockReturnValue({
      user: {
        id: 'user-1',
        name: 'John Contractor',
        email: 'john@example.com',
        role: 'Main-Contractor',
      },
      session: { user: { id: 'user-1' } },
      authReady: true,
    });

    render(
      <MemoryRouter initialEntries={['/variation-orders?job=job-1']}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Wait for variation orders to load
    await waitFor(() => {
      expect(screen.getByText('Additional Foundation Work')).toBeInTheDocument();
    });

    // Verify Main-Contractor CAN see action buttons
    const editButtons = screen.getAllByRole('button', { name: /edit/i });
    expect(editButtons.length).toBeGreaterThan(0);

    const deleteButtons = screen.getAllByRole('button', { name: /delete/i });
    expect(deleteButtons.length).toBeGreaterThan(0);

    // Verify "New Order" button IS present
    expect(screen.getByRole('button', { name: /new order/i })).toBeInTheDocument();

    // Verify management description is shown (not read-only)
    expect(screen.getByText('Manage project variation orders and requests')).toBeInTheDocument();
  });

  it('should allow Clients to see Accept/Decline buttons for pending VOs (not read-only)', async () => {
    // Mock Client user
    mockUseAuth.mockReturnValue({
      user: {
        id: 'user-2',
        name: 'Jane Client',
        email: 'jane@example.com',
        role: 'Client',
      },
      session: { user: { id: 'user-2' } },
      authReady: true,
    });

    render(
      <MemoryRouter initialEntries={['/variation-orders?job=job-1']}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Wait for variation orders to load
    await waitFor(() => {
      expect(screen.getByText('Additional Foundation Work')).toBeInTheDocument();
    });

    // Verify Client CAN see Accept/Decline buttons for pending VO
    expect(screen.getByRole('button', { name: /accept/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /decline/i })).toBeInTheDocument();

    // Verify Client CANNOT see Edit/Delete buttons
    expect(screen.queryByRole('button', { name: /edit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();

    // Verify "New Order" button is NOT present
    expect(screen.queryByRole('button', { name: /new order/i })).not.toBeInTheDocument();
  });
});
