import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter, MemoryRouter } from "react-router-dom";
import VariationOrderPage from "./VariationOrderPage";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

// Mock dependencies
vi.mock("@/contexts/AuthContext");
vi.mock("@/lib/supabase");
vi.mock("@/lib/supabase-utils", () => ({
  supabaseUtils: {
    fetchVariationOrders: vi.fn(() => Promise.resolve([])),
  },
}));

const mockUseAuth = useAuth as ReturnType<typeof vi.fn>;

describe("VariationOrderPage - JobContextValidator Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Default auth state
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

  it("should show job selection interface when job_id is missing", async () => {
    // Mock supabase to return jobs for selection
    (supabase.from as any) = vi.fn(() => ({
      select: vi.fn(() => ({
        order: vi.fn(() => ({
          data: [
            {
              id: "job-1",
              title: "Test Job",
              client: "Test Client",
              location: "Test Location",
              status: "in-progress",
              progress: 50,
            },
          ],
          error: null,
        })),
      })),
    }));

    render(
      <MemoryRouter initialEntries={["/variation-orders"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Should show job selection interface
    await waitFor(() => {
      expect(screen.getByText("Variation Orders")).toBeInTheDocument();
      expect(screen.getByText("Please select a job to view variation orders")).toBeInTheDocument();
    });
  });

  it("should show variation orders when job_id is present and valid", async () => {
    // Mock job validation
    (supabase.from as any) = vi.fn((table: string) => {
      if (table === "jobs") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: vi.fn(() => Promise.resolve({
                data: { id: "job-1", title: "Test Job" },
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

    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Should show variation orders page with Change Job button
    await waitFor(() => {
      expect(screen.getByText("Variation Orders")).toBeInTheDocument();
      expect(screen.getByText("Change Job")).toBeInTheDocument();
    });
  });

  it("should show error when job_id is invalid", async () => {
    // Mock job validation to return error
    (supabase.from as any) = vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({
            data: null,
            error: { code: "PGRST116", message: "No rows found" },
          })),
        })),
      })),
    }));

    render(
      <MemoryRouter initialEntries={["/variation-orders?job=invalid-job"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Should show error message
    await waitFor(() => {
      expect(screen.getByText("Invalid Job Context")).toBeInTheDocument();
      expect(screen.getByText(/Job not found/)).toBeInTheDocument();
    });
  });

  it("should show New Order button for Main-Contractor", async () => {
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

    // Mock job validation
    (supabase.from as any) = vi.fn((table: string) => {
      if (table === "jobs") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: vi.fn(() => Promise.resolve({
                data: { id: "job-1", title: "Test Job" },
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

    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("New Order")).toBeInTheDocument();
    });
  });

  it("should not show New Order button for non-Main-Contractor", async () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: "user-1",
        name: "Test User",
        role: "Client",
      },
      authReady: true,
      session: {},
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    // Mock job validation
    (supabase.from as any) = vi.fn((table: string) => {
      if (table === "jobs") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: vi.fn(() => Promise.resolve({
                data: { id: "job-1", title: "Test Job" },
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

    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.queryByText("New Order")).not.toBeInTheDocument();
      expect(screen.getByText("Change Job")).toBeInTheDocument();
    });
  });
});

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

    const user = userEvent.setup();
    
    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Open form
    await waitFor(() => {
      expect(screen.getByText("New Order")).toBeInTheDocument();
    });
    await user.click(screen.getByText("New Order"));

    // Fill form with negative amount
    await waitFor(() => {
      expect(screen.getByLabelText(/Title/)).toBeInTheDocument();
    });
    
    const titleInput = screen.getByLabelText(/Title/);
    const descriptionInput = screen.getByLabelText(/Description/);
    const amountInput = screen.getByLabelText(/Amount/);
    
    await user.type(titleInput, "Test VO");
    await user.type(descriptionInput, "Test description");
    await user.type(amountInput, "-100");

    // Submit form
    const submitButton = screen.getByText(/Create Variation Order/);
    await user.click(submitButton);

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

    const user = userEvent.setup();
    
    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Open form
    await waitFor(() => {
      expect(screen.getByText("New Order")).toBeInTheDocument();
    });
    await user.click(screen.getByText("New Order"));

    // Fill form with valid data
    await waitFor(() => {
      expect(screen.getByLabelText(/Title/)).toBeInTheDocument();
    });
    
    const titleInput = screen.getByLabelText(/Title/);
    const descriptionInput = screen.getByLabelText(/Description/);
    const amountInput = screen.getByLabelText(/Amount/);
    
    await user.type(titleInput, "Test VO");
    await user.type(descriptionInput, "Test description");
    await user.type(amountInput, "5000");

    // Submit form
    const submitButton = screen.getByText(/Create Variation Order/);
    await user.click(submitButton);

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

    const user = userEvent.setup();
    
    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Open form
    await waitFor(() => {
      expect(screen.getByText("New Order")).toBeInTheDocument();
    });
    await user.click(screen.getByText("New Order"));

    // Submit form without filling any fields
    await waitFor(() => {
      expect(screen.getByText(/Create Variation Order/)).toBeInTheDocument();
    });
    
    const submitButton = screen.getByText(/Create Variation Order/);
    await user.click(submitButton);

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

    const user = userEvent.setup();
    
    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Open form
    await waitFor(() => {
      expect(screen.getByText("New Order")).toBeInTheDocument();
    });
    await user.click(screen.getByText("New Order"));

    // Fill form with valid data
    await waitFor(() => {
      expect(screen.getByLabelText(/Title/)).toBeInTheDocument();
    });
    
    const titleInput = screen.getByLabelText(/Title/);
    const descriptionInput = screen.getByLabelText(/Description/);
    const amountInput = screen.getByLabelText(/Amount/);
    
    await user.type(titleInput, "New Foundation Work");
    await user.type(descriptionInput, "Additional foundation work required");
    await user.type(amountInput, "15000");

    // Submit form
    const submitButton = screen.getByText(/Create Variation Order/);
    await user.click(submitButton);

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

describe("VariationOrderPage - Task 9.2: Variation Order List Display", () => {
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

  it("should fetch and display all variation orders for selected job", async () => {
    const mockOrders = [
      {
        id: "vo-1",
        job_id: "job-1",
        title: "Additional Foundation Work",
        description: "Extra foundation work required due to soil conditions",
        amount: 15000,
        status: "pending",
        requested_by: "user-1",
        reviewed_by: null,
        created_at: "2024-01-15T10:00:00Z",
        updated_at: "2024-01-15T10:00:00Z",
        job: { title: "Test Job", client: "Test Client" },
        requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
        reviewed_by_user: null,
      },
      {
        id: "vo-2",
        job_id: "job-1",
        title: "Electrical Upgrade",
        description: "Upgrade electrical system to meet new requirements",
        amount: 8500,
        status: "accepted",
        requested_by: "user-1",
        reviewed_by: "user-2",
        created_at: "2024-01-10T10:00:00Z",
        updated_at: "2024-01-12T14:30:00Z",
        job: { title: "Test Job", client: "Test Client" },
        requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
        reviewed_by_user: { name: "Jane Client", role: "Client" },
      },
    ];

    // Mock supabase-utils
    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue(mockOrders);

    // Mock job validation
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

    // Wait for orders to load and verify all are displayed
    await waitFor(() => {
      expect(screen.getByText("Additional Foundation Work")).toBeInTheDocument();
      expect(screen.getByText("Electrical Upgrade")).toBeInTheDocument();
    });

    // Verify fetchVariationOrders was called with correct job_id
    expect(supabaseUtils.fetchVariationOrders).toHaveBeenCalledWith("job-1");
  });

  it("should display VO cards with all required fields: title, description, amount, status, requested_by, reviewed_by", async () => {
    const mockOrder = {
      id: "vo-1",
      job_id: "job-1",
      title: "Plumbing Modification",
      description: "Modify plumbing layout per client request",
      amount: 12500,
      status: "accepted",
      requested_by: "user-1",
      reviewed_by: "user-2",
      created_at: "2024-01-15T10:00:00Z",
      updated_at: "2024-01-16T15:00:00Z",
      job: { title: "Test Job", client: "Test Client" },
      requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
      reviewed_by_user: { name: "Jane Client", role: "Client" },
    };

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);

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

    await waitFor(() => {
      // Verify title
      expect(screen.getByText("Plumbing Modification")).toBeInTheDocument();
      
      // Verify description
      expect(screen.getByText("Modify plumbing layout per client request")).toBeInTheDocument();
      
      // Verify amount
      expect(screen.getByText("$12,500")).toBeInTheDocument();
      
      // Verify status
      expect(screen.getByText("Accepted")).toBeInTheDocument();
      
      // Verify requested_by
      expect(screen.getByText("John Contractor")).toBeInTheDocument();
      
      // Verify reviewed_by
      expect(screen.getByText("Jane Client")).toBeInTheDocument();
    });
  });

  it("should display status badge with yellow color for pending orders", async () => {
    const mockOrder = {
      id: "vo-1",
      job_id: "job-1",
      title: "Pending Order",
      description: "Test description",
      amount: 5000,
      status: "pending",
      requested_by: "user-1",
      reviewed_by: null,
      created_at: "2024-01-15T10:00:00Z",
      updated_at: "2024-01-15T10:00:00Z",
      job: { title: "Test Job", client: "Test Client" },
      requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
      reviewed_by_user: null,
    };

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);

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

    const { container } = render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      const badge = screen.getByText("Pending");
      expect(badge).toBeInTheDocument();
      // Check if badge has the pending variant classes (yellow/warning colors)
      expect(badge.className).toContain("border-warning");
      expect(badge.className).toContain("bg-warning");
      expect(badge.className).toContain("text-warning");
    });
  });

  it("should display status badge with green color for accepted orders", async () => {
    const mockOrder = {
      id: "vo-1",
      job_id: "job-1",
      title: "Accepted Order",
      description: "Test description",
      amount: 5000,
      status: "accepted",
      requested_by: "user-1",
      reviewed_by: "user-2",
      created_at: "2024-01-15T10:00:00Z",
      updated_at: "2024-01-16T10:00:00Z",
      job: { title: "Test Job", client: "Test Client" },
      requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
      reviewed_by_user: { name: "Jane Client", role: "Client" },
    };

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);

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

    await waitFor(() => {
      const badge = screen.getByText("Accepted");
      expect(badge).toBeInTheDocument();
      // Check if badge has the approved variant classes (green/success colors)
      expect(badge.className).toContain("border-success");
      expect(badge.className).toContain("bg-success");
      expect(badge.className).toContain("text-success");
    });
  });

  it("should display status badge with red color for rejected orders", async () => {
    const mockOrder = {
      id: "vo-1",
      job_id: "job-1",
      title: "Rejected Order",
      description: "Test description",
      amount: 5000,
      status: "rejected",
      requested_by: "user-1",
      reviewed_by: "user-2",
      created_at: "2024-01-15T10:00:00Z",
      updated_at: "2024-01-16T10:00:00Z",
      job: { title: "Test Job", client: "Test Client" },
      requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
      reviewed_by_user: { name: "Jane Client", role: "Client" },
    };

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);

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

    await waitFor(() => {
      const badge = screen.getByText("Rejected");
      expect(badge).toBeInTheDocument();
      // Check if badge has the rejected variant classes (red/destructive colors)
      expect(badge.className).toContain("border-destructive");
      expect(badge.className).toContain("bg-destructive");
      expect(badge.className).toContain("text-destructive");
    });
  });

  it("should not display reviewed_by field when order is pending", async () => {
    const mockOrder = {
      id: "vo-1",
      job_id: "job-1",
      title: "Pending Order",
      description: "Test description",
      amount: 5000,
      status: "pending",
      requested_by: "user-1",
      reviewed_by: null,
      created_at: "2024-01-15T10:00:00Z",
      updated_at: "2024-01-15T10:00:00Z",
      job: { title: "Test Job", client: "Test Client" },
      requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
      reviewed_by_user: null,
    };

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);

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

    await waitFor(() => {
      expect(screen.getByText("Pending Order")).toBeInTheDocument();
      // Reviewed By label should not be present for pending orders
      expect(screen.queryByText("Reviewed By")).not.toBeInTheDocument();
    });
  });
});

describe("VariationOrderPage - Task 9.6: Variation Order Review Workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should display Accept and Decline buttons for Clients on pending VOs", async () => {
    // Set user as Client
    mockUseAuth.mockReturnValue({
      user: {
        id: "client-1",
        name: "Client User",
        role: "Client",
      },
      authReady: true,
      session: {},
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    const mockOrder = {
      id: "vo-1",
      job_id: "job-1",
      title: "Pending Order",
      description: "Test description",
      amount: 5000,
      status: "pending",
      requested_by: "user-1",
      reviewed_by: null,
      review_comment: null,
      created_at: "2024-01-15T10:00:00Z",
      updated_at: "2024-01-15T10:00:00Z",
      job: { title: "Test Job", client: "Test Client" },
      requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
      reviewed_by_user: null,
    };

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);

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

    await waitFor(() => {
      expect(screen.getByText("Accept")).toBeInTheDocument();
      expect(screen.getByText("Decline")).toBeInTheDocument();
    });
  });

  it("should not display Accept/Decline buttons for non-Client roles", async () => {
    // Set user as Sub-Contractor
    mockUseAuth.mockReturnValue({
      user: {
        id: "subcon-1",
        name: "SubCon User",
        role: "Sub-Contractor",
      },
      authReady: true,
      session: {},
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    const mockOrder = {
      id: "vo-1",
      job_id: "job-1",
      title: "Pending Order",
      description: "Test description",
      amount: 5000,
      status: "pending",
      requested_by: "user-1",
      reviewed_by: null,
      review_comment: null,
      created_at: "2024-01-15T10:00:00Z",
      updated_at: "2024-01-15T10:00:00Z",
      job: { title: "Test Job", client: "Test Client" },
      requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
      reviewed_by_user: null,
    };

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);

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

    await waitFor(() => {
      expect(screen.getByText("Pending Order")).toBeInTheDocument();
      expect(screen.queryByText("Accept")).not.toBeInTheDocument();
      expect(screen.queryByText("Decline")).not.toBeInTheDocument();
    });
  });

  it("should not display Accept/Decline buttons for non-pending VOs", async () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: "client-1",
        name: "Client User",
        role: "Client",
      },
      authReady: true,
      session: {},
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    const mockOrder = {
      id: "vo-1",
      job_id: "job-1",
      title: "Accepted Order",
      description: "Test description",
      amount: 5000,
      status: "accepted",
      requested_by: "user-1",
      reviewed_by: "client-1",
      review_comment: "Looks good",
      created_at: "2024-01-15T10:00:00Z",
      updated_at: "2024-01-16T10:00:00Z",
      job: { title: "Test Job", client: "Test Client" },
      requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
      reviewed_by_user: { name: "Client User", role: "Client" },
    };

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);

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

    await waitFor(() => {
      expect(screen.getByText("Accepted Order")).toBeInTheDocument();
      expect(screen.queryByText("Accept")).not.toBeInTheDocument();
      expect(screen.queryByText("Decline")).not.toBeInTheDocument();
    });
  });

  it("should show confirmation modal with comment field when Accept is clicked", async () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: "client-1",
        name: "Client User",
        role: "Client",
      },
      authReady: true,
      session: {},
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    const mockOrder = {
      id: "vo-1",
      job_id: "job-1",
      title: "Pending Order",
      description: "Test description",
      amount: 5000,
      status: "pending",
      requested_by: "user-1",
      reviewed_by: null,
      review_comment: null,
      created_at: "2024-01-15T10:00:00Z",
      updated_at: "2024-01-15T10:00:00Z",
      job: { title: "Test Job", client: "Test Client" },
      requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
      reviewed_by_user: null,
    };

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);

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

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Click Accept button
    await waitFor(() => {
      expect(screen.getByText("Accept")).toBeInTheDocument();
    });
    
    await user.click(screen.getByText("Accept"));

    // Verify modal is shown with comment field
    await waitFor(() => {
      expect(screen.getByText("Accept Variation Order?")).toBeInTheDocument();
      expect(screen.getByText(/Are you sure you want to accept this variation order/)).toBeInTheDocument();
      expect(screen.getByLabelText(/Comment/)).toBeInTheDocument();
    });
  });

  it("should show confirmation modal with comment field when Decline is clicked", async () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: "client-1",
        name: "Client User",
        role: "Client",
      },
      authReady: true,
      session: {},
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    const mockOrder = {
      id: "vo-1",
      job_id: "job-1",
      title: "Pending Order",
      description: "Test description",
      amount: 5000,
      status: "pending",
      requested_by: "user-1",
      reviewed_by: null,
      review_comment: null,
      created_at: "2024-01-15T10:00:00Z",
      updated_at: "2024-01-15T10:00:00Z",
      job: { title: "Test Job", client: "Test Client" },
      requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
      reviewed_by_user: null,
    };

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);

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

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Click Decline button
    await waitFor(() => {
      expect(screen.getByText("Decline")).toBeInTheDocument();
    });
    
    await user.click(screen.getByText("Decline"));

    // Verify modal is shown with comment field
    await waitFor(() => {
      expect(screen.getByText("Decline Variation Order?")).toBeInTheDocument();
      expect(screen.getByText(/Are you sure you want to decline this variation order/)).toBeInTheDocument();
      expect(screen.getByLabelText(/Comment/)).toBeInTheDocument();
    });
  });

  it("should update status to accepted and set reviewed_by when Client accepts with comment", async () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: "client-1",
        name: "Client User",
        role: "Client",
      },
      authReady: true,
      session: {},
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    const mockOrder = {
      id: "vo-1",
      job_id: "job-1",
      title: "Pending Order",
      description: "Test description",
      amount: 5000,
      status: "pending",
      requested_by: "user-1",
      reviewed_by: null,
      review_comment: null,
      created_at: "2024-01-15T10:00:00Z",
      updated_at: "2024-01-15T10:00:00Z",
      job: { title: "Test Job", client: "Test Client" },
      requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
      reviewed_by_user: null,
    };

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);
    (supabaseUtils.updateVariationOrder as any) = vi.fn().mockResolvedValue({
      ...mockOrder,
      status: "accepted",
      reviewed_by: "client-1",
      review_comment: "Approved for additional work",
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

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Click Accept button
    await waitFor(() => {
      expect(screen.getByText("Accept")).toBeInTheDocument();
    });
    
    await user.click(screen.getByText("Accept"));

    // Fill in comment
    await waitFor(() => {
      expect(screen.getByLabelText(/Comment/)).toBeInTheDocument();
    });
    
    const commentField = screen.getByLabelText(/Comment/);
    await user.type(commentField, "Approved for additional work");

    // Confirm acceptance
    const confirmButton = screen.getAllByText("Accept").find(btn => 
      btn.closest('[role="dialog"]')
    );
    await user.click(confirmButton!);

    // Verify updateVariationOrder was called with correct data
    await waitFor(() => {
      expect(supabaseUtils.updateVariationOrder).toHaveBeenCalledWith("vo-1", {
        status: "accepted",
        reviewed_by: "client-1",
        review_comment: "Approved for additional work",
      });
    });
  });

  it("should update status to rejected and set reviewed_by when Client declines with comment", async () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: "client-1",
        name: "Client User",
        role: "Client",
      },
      authReady: true,
      session: {},
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    const mockOrder = {
      id: "vo-1",
      job_id: "job-1",
      title: "Pending Order",
      description: "Test description",
      amount: 5000,
      status: "pending",
      requested_by: "user-1",
      reviewed_by: null,
      review_comment: null,
      created_at: "2024-01-15T10:00:00Z",
      updated_at: "2024-01-15T10:00:00Z",
      job: { title: "Test Job", client: "Test Client" },
      requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
      reviewed_by_user: null,
    };

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);
    (supabaseUtils.updateVariationOrder as any) = vi.fn().mockResolvedValue({
      ...mockOrder,
      status: "rejected",
      reviewed_by: "client-1",
      review_comment: "Cost is too high",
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

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Click Decline button
    await waitFor(() => {
      expect(screen.getByText("Decline")).toBeInTheDocument();
    });
    
    await user.click(screen.getByText("Decline"));

    // Fill in comment
    await waitFor(() => {
      expect(screen.getByLabelText(/Comment/)).toBeInTheDocument();
    });
    
    const commentField = screen.getByLabelText(/Comment/);
    await user.type(commentField, "Cost is too high");

    // Confirm decline
    const confirmButton = screen.getAllByText("Decline").find(btn => 
      btn.closest('[role="dialog"]')
    );
    await user.click(confirmButton!);

    // Verify updateVariationOrder was called with correct data
    await waitFor(() => {
      expect(supabaseUtils.updateVariationOrder).toHaveBeenCalledWith("vo-1", {
        status: "rejected",
        reviewed_by: "client-1",
        review_comment: "Cost is too high",
      });
    });
  });

  it("should allow Client to review without adding a comment", async () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: "client-1",
        name: "Client User",
        role: "Client",
      },
      authReady: true,
      session: {},
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    const mockOrder = {
      id: "vo-1",
      job_id: "job-1",
      title: "Pending Order",
      description: "Test description",
      amount: 5000,
      status: "pending",
      requested_by: "user-1",
      reviewed_by: null,
      review_comment: null,
      created_at: "2024-01-15T10:00:00Z",
      updated_at: "2024-01-15T10:00:00Z",
      job: { title: "Test Job", client: "Test Client" },
      requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
      reviewed_by_user: null,
    };

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);
    (supabaseUtils.updateVariationOrder as any) = vi.fn().mockResolvedValue({
      ...mockOrder,
      status: "accepted",
      reviewed_by: "client-1",
      review_comment: null,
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

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
        <VariationOrderPage />
      </MemoryRouter>
    );

    // Click Accept button
    await waitFor(() => {
      expect(screen.getByText("Accept")).toBeInTheDocument();
    });
    
    await user.click(screen.getByText("Accept"));

    // Don't fill in comment, just confirm
    await waitFor(() => {
      expect(screen.getByLabelText(/Comment/)).toBeInTheDocument();
    });

    const confirmButton = screen.getAllByText("Accept").find(btn => 
      btn.closest('[role="dialog"]')
    );
    await user.click(confirmButton!);

    // Verify updateVariationOrder was called with null comment
    await waitFor(() => {
      expect(supabaseUtils.updateVariationOrder).toHaveBeenCalledWith("vo-1", {
        status: "accepted",
        reviewed_by: "client-1",
        review_comment: null,
      });
    });
  });

  it("should display review comment when present on reviewed orders", async () => {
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

    const mockOrder = {
      id: "vo-1",
      job_id: "job-1",
      title: "Accepted Order",
      description: "Test description",
      amount: 5000,
      status: "accepted",
      requested_by: "user-1",
      reviewed_by: "client-1",
      review_comment: "This looks good, approved for the additional work.",
      created_at: "2024-01-15T10:00:00Z",
      updated_at: "2024-01-16T10:00:00Z",
      job: { title: "Test Job", client: "Test Client" },
      requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
      reviewed_by_user: { name: "Client User", role: "Client" },
    };

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);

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

    await waitFor(() => {
      expect(screen.getByText("Review Comment")).toBeInTheDocument();
      expect(screen.getByText("This looks good, approved for the additional work.")).toBeInTheDocument();
    });
  });

  it("should not display review comment section when comment is null", async () => {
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

    const mockOrder = {
      id: "vo-1",
      job_id: "job-1",
      title: "Accepted Order",
      description: "Test description",
      amount: 5000,
      status: "accepted",
      requested_by: "user-1",
      reviewed_by: "client-1",
      review_comment: null,
      created_at: "2024-01-15T10:00:00Z",
      updated_at: "2024-01-16T10:00:00Z",
      job: { title: "Test Job", client: "Test Client" },
      requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
      reviewed_by_user: { name: "Client User", role: "Client" },
    };

    const { supabaseUtils } = await import("@/lib/supabase-utils");
    (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);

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

    await waitFor(() => {
      expect(screen.getByText("Accepted Order")).toBeInTheDocument();
      expect(screen.queryByText("Review Comment")).not.toBeInTheDocument();
    });
  });
});
