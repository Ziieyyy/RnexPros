import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import VariationOrderPage from "./VariationOrderPage";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

// Mock dependencies
vi.mock("@/contexts/AuthContext");
vi.mock("@/lib/supabase");
vi.mock("@/lib/supabase-utils", () => ({
  supabaseUtils: {
    fetchVariationOrders: vi.fn(() => Promise.resolve([])),
    createVariationOrder: vi.fn(),
  },
}));

const mockUseAuth = useAuth as ReturnType<typeof vi.fn>;

describe("VariationOrderPage - Task 9.3: Variation Order Creation Form", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    mockUseAuth.mockReturnValue({
      user: {
        id: "user-1",
        name: "Test User",
        role: "Main-Contractor",
      },
      authReady: true,
      session: {},
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });
  });

  it("should display creation form with required fields: title, description, amount", async () => {
    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);

    (supabase.from as any) = vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({
            data: { id: "job-1", title: "Test Job" },
            error: null,
          })),
        })),
      })),
    }));
    
    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Click New Order button
    await waitFor(() => {
      expect(screen.getByText("New Order")).toBeInTheDocument();
    });
    
    const newOrderButton = screen.getByText("New Order");
    fireEvent.click(newOrderButton);

    // Verify form fields are present
    await waitFor(() => {
      expect(screen.getByText("Create Variation Order")).toBeInTheDocument();
      expect(screen.getByLabelText(/Title/)).toBeInTheDocument();
      expect(screen.getByLabelText(/Description/)).toBeInTheDocument();
      expect(screen.getByLabelText(/Amount/)).toBeInTheDocument();
    });
  });

  it("should validate that amount is greater than 0", async () => {
    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);
    (supabaseUtils.createVariationOrder as any) = vi.fn();

    (supabase.from as any) = vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({
            data: { id: "job-1", title: "Test Job" },
            error: null,
          })),
        })),
      })),
    }));
    
    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Open form
    await waitFor(() => {
      expect(screen.getByText("New Order")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText("New Order"));

    // Fill form with invalid amount (0)
    await waitFor(() => {
      expect(screen.getByLabelText(/Title/)).toBeInTheDocument();
    });
    
    const titleInput = screen.getByLabelText(/Title/);
    const descriptionInput = screen.getByLabelText(/Description/);
    const amountInput = screen.getByLabelText(/Amount/);
    
    fireEvent.change(titleInput, { target: { value: "Test VO" } });
    fireEvent.change(descriptionInput, { target: { value: "Test description" } });
    fireEvent.change(amountInput, { target: { value: "0" } });

    // Submit form
    const submitButton = screen.getByText(/Create Variation Order/);
    fireEvent.click(submitButton);

    // Verify error message
    await waitFor(() => {
      expect(screen.getByText("Amount must be greater than 0")).toBeInTheDocument();
    });

    // Verify createVariationOrder was not called
    expect(supabaseUtils.createVariationOrder).not.toHaveBeenCalled();
  });

  it("should validate that amount is greater than 0 for negative values", async () => {
    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);
    (supabaseUtils.createVariationOrder as any) = vi.fn();

    (supabase.from as any) = vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({
            data: { id: "job-1", title: "Test Job" },
            error: null,
          })),
        })),
      })),
    }));
    
    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Open form
    await waitFor(() => {
      expect(screen.getByText("New Order")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText("New Order"));

    // Fill form with negative amount
    await waitFor(() => {
      expect(screen.getByLabelText(/Title/)).toBeInTheDocument();
    });
    
    const titleInput = screen.getByLabelText(/Title/);
    const descriptionInput = screen.getByLabelText(/Description/);
    const amountInput = screen.getByLabelText(/Amount/);
    
    fireEvent.change(titleInput, { target: { value: "Test VO" } });
    fireEvent.change(descriptionInput, { target: { value: "Test description" } });
    fireEvent.change(amountInput, { target: { value: "-100" } });

    // Submit form
    const submitButton = screen.getByText(/Create Variation Order/);
    fireEvent.click(submitButton);

    // Verify error message
    await waitFor(() => {
      expect(screen.getByText("Amount must be greater than 0")).toBeInTheDocument();
    });

    // Verify createVariationOrder was not called
    expect(supabaseUtils.createVariationOrder).not.toHaveBeenCalled();
  });

  it("should auto-set requested_by to current user when creating variation order", async () => {
    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);
    (supabaseUtils.createVariationOrder as any) = vi.fn().mockResolvedValue({
      id: "vo-1",
      title: "Test VO",
      description: "Test description",
      amount: 5000,
      requested_by: "user-1",
      status: "pending",
    });

    (supabase.from as any) = vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({
            data: { id: "job-1", title: "Test Job" },
            error: null,
          })),
        })),
      })),
    }));
    
    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Open form
    await waitFor(() => {
      expect(screen.getByText("New Order")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText("New Order"));

    // Fill form with valid data
    await waitFor(() => {
      expect(screen.getByLabelText(/Title/)).toBeInTheDocument();
    });
    
    const titleInput = screen.getByLabelText(/Title/);
    const descriptionInput = screen.getByLabelText(/Description/);
    const amountInput = screen.getByLabelText(/Amount/);
    
    fireEvent.change(titleInput, { target: { value: "Test VO" } });
    fireEvent.change(descriptionInput, { target: { value: "Test description" } });
    fireEvent.change(amountInput, { target: { value: "5000" } });

    // Submit form
    const submitButton = screen.getByText(/Create Variation Order/);
    fireEvent.click(submitButton);

    // Verify createVariationOrder was called with requested_by set to current user
    await waitFor(() => {
      expect(supabaseUtils.createVariationOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Test VO",
          description: "Test description",
          amount: 5000,
          requested_by: "user-1", // Current user ID
          job_id: "job-1",
        })
      );
    });
  });

  it("should restrict creation form access to Main-Contractor role only", async () => {
    // Test with Client role
    mockUseAuth.mockReturnValue({
      user: {
        id: "user-2",
        name: "Client User",
        role: "Client",
      },
      authReady: true,
      session: {},
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);

    (supabase.from as any) = vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({
            data: { id: "job-1", title: "Test Job" },
            error: null,
          })),
        })),
      })),
    }));

    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Verify New Order button is not present for non-Main-Contractor
    await waitFor(() => {
      expect(screen.queryByText("New Order")).not.toBeInTheDocument();
    });
  });

  it("should validate all required fields before submission", async () => {
    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);
    (supabaseUtils.createVariationOrder as any) = vi.fn();

    (supabase.from as any) = vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({
            data: { id: "job-1", title: "Test Job" },
            error: null,
          })),
        })),
      })),
    }));
    
    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Open form
    await waitFor(() => {
      expect(screen.getByText("New Order")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText("New Order"));

    // Submit form without filling any fields
    await waitFor(() => {
      expect(screen.getByText(/Create Variation Order/)).toBeInTheDocument();
    });
    
    const submitButton = screen.getByText(/Create Variation Order/);
    fireEvent.click(submitButton);

    // Verify all validation errors are shown
    await waitFor(() => {
      expect(screen.getByText("Title is required")).toBeInTheDocument();
      expect(screen.getByText("Description is required")).toBeInTheDocument();
      expect(screen.getByText("Amount is required")).toBeInTheDocument();
    });

    // Verify createVariationOrder was not called
    expect(supabaseUtils.createVariationOrder).not.toHaveBeenCalled();
  });

  it("should successfully create variation order with valid data", async () => {
    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);
    (supabaseUtils.createVariationOrder as any) = vi.fn().mockResolvedValue({
      id: "vo-1",
      title: "New Foundation Work",
      description: "Additional foundation work required",
      amount: 15000,
      requested_by: "user-1",
      status: "pending",
      job_id: "job-1",
    });

    (supabase.from as any) = vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({
            data: { id: "job-1", title: "Test Job" },
            error: null,
          })),
        })),
      })),
    }));
    
    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Open form
    await waitFor(() => {
      expect(screen.getByText("New Order")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText("New Order"));

    // Fill form with valid data
    await waitFor(() => {
      expect(screen.getByLabelText(/Title/)).toBeInTheDocument();
    });
    
    const titleInput = screen.getByLabelText(/Title/);
    const descriptionInput = screen.getByLabelText(/Description/);
    const amountInput = screen.getByLabelText(/Amount/);
    
    fireEvent.change(titleInput, { target: { value: "New Foundation Work" } });
    fireEvent.change(descriptionInput, { target: { value: "Additional foundation work required" } });
    fireEvent.change(amountInput, { target: { value: "15000" } });

    // Submit form
    const submitButton = screen.getByText(/Create Variation Order/);
    fireEvent.click(submitButton);

    // Verify createVariationOrder was called with correct data
    await waitFor(() => {
      expect(supabaseUtils.createVariationOrder).toHaveBeenCalledWith({
        title: "New Foundation Work",
        description: "Additional foundation work required",
        amount: 15000,
        requested_by: "user-1",
        job_id: "job-1",
      });
    });
  });
});
