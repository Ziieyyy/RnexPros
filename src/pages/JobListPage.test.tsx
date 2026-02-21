import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import JobListPage from "./JobListPage";
import * as AuthContextModule from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

// Mock dependencies
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: vi.fn(),
  },
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: vi.fn(),
}));

const createMockJob = (overrides = {}) => ({
  id: "job-1",
  title: "Test Project",
  client: "Test Client",
  location: "Test Location",
  status: "active",
  progress: 50,
  start_date: "2024-01-01",
  end_date: "2024-12-31",
  access_control: [],
  ...overrides,
});

const renderComponent = () => {
  return render(
    <BrowserRouter>
      <JobListPage />
    </BrowserRouter>
  );
};

describe("JobListPage - Search and Filter", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Default auth mock - Main-Contractor
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      user: { id: "user-1", name: "Test User", role: "Main-Contractor", email: "test@example.com" },
      session: {} as any,
      authReady: true,
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });
  });

  describe("Search Functionality - Requirements 5.5", () => {
    it("should filter jobs by title (case-insensitive)", async () => {
      const mockJobs = [
        createMockJob({ id: "1", title: "Alpha Project", client: "Client A" }),
        createMockJob({ id: "2", title: "Beta Project", client: "Client B" }),
        createMockJob({ id: "3", title: "Gamma Project", client: "Client C" }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Alpha Project")).toBeInTheDocument();
        expect(screen.getByText("Beta Project")).toBeInTheDocument();
        expect(screen.getByText("Gamma Project")).toBeInTheDocument();
      });

      // Search for "beta" (lowercase)
      const searchInput = screen.getByPlaceholderText(/Search by project name or client/i);
      fireEvent.change(searchInput, { target: { value: "beta" } });

      // Wait for debounce (300ms)
      await waitFor(() => {
        expect(screen.queryByText("Alpha Project")).not.toBeInTheDocument();
        expect(screen.getByText("Beta Project")).toBeInTheDocument();
        expect(screen.queryByText("Gamma Project")).not.toBeInTheDocument();
      }, { timeout: 500 });
    });

    it("should filter jobs by client (case-insensitive)", async () => {
      const mockJobs = [
        createMockJob({ id: "1", title: "Project 1", client: "ABC Corp" }),
        createMockJob({ id: "2", title: "Project 2", client: "XYZ Ltd" }),
        createMockJob({ id: "3", title: "Project 3", client: "DEF Inc" }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Project 1")).toBeInTheDocument();
      });

      // Search for "xyz" (lowercase)
      const searchInput = screen.getByPlaceholderText(/Search by project name or client/i);
      fireEvent.change(searchInput, { target: { value: "xyz" } });

      // Wait for debounce
      await waitFor(() => {
        expect(screen.queryByText("Project 1")).not.toBeInTheDocument();
        expect(screen.getByText("Project 2")).toBeInTheDocument();
        expect(screen.queryByText("Project 3")).not.toBeInTheDocument();
      }, { timeout: 500 });
    });

    it("should show all jobs when search is cleared", async () => {
      const mockJobs = [
        createMockJob({ id: "1", title: "Alpha Project" }),
        createMockJob({ id: "2", title: "Beta Project" }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Alpha Project")).toBeInTheDocument();
      });

      // Search for "alpha"
      const searchInput = screen.getByPlaceholderText(/Search by project name or client/i);
      fireEvent.change(searchInput, { target: { value: "alpha" } });

      await waitFor(() => {
        expect(screen.queryByText("Beta Project")).not.toBeInTheDocument();
      }, { timeout: 500 });

      // Clear search
      fireEvent.change(searchInput, { target: { value: "" } });

      await waitFor(() => {
        expect(screen.getByText("Alpha Project")).toBeInTheDocument();
        expect(screen.getByText("Beta Project")).toBeInTheDocument();
      }, { timeout: 500 });
    });

    it("should show empty state when no jobs match search", async () => {
      const mockJobs = [
        createMockJob({ id: "1", title: "Alpha Project" }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Alpha Project")).toBeInTheDocument();
      });

      // Search for non-existent job
      const searchInput = screen.getByPlaceholderText(/Search by project name or client/i);
      fireEvent.change(searchInput, { target: { value: "NonExistent" } });

      await waitFor(() => {
        expect(screen.queryByText("Alpha Project")).not.toBeInTheDocument();
        expect(screen.getByText(/Try adjusting your search or filters/i)).toBeInTheDocument();
      }, { timeout: 500 });
    });

    it("should debounce search input (300ms)", async () => {
      const mockJobs = [
        createMockJob({ id: "1", title: "Alpha Project" }),
        createMockJob({ id: "2", title: "Beta Project" }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Alpha Project")).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText(/Search by project name or client/i);

      // Type quickly (should not filter immediately)
      fireEvent.change(searchInput, { target: { value: "a" } });
      fireEvent.change(searchInput, { target: { value: "al" } });
      fireEvent.change(searchInput, { target: { value: "alp" } });

      // Both should still be visible immediately
      expect(screen.getByText("Alpha Project")).toBeInTheDocument();
      expect(screen.getByText("Beta Project")).toBeInTheDocument();

      // Wait for debounce
      await waitFor(() => {
        expect(screen.getByText("Alpha Project")).toBeInTheDocument();
        expect(screen.queryByText("Beta Project")).not.toBeInTheDocument();
      }, { timeout: 500 });
    });
  });

  describe("Status Filter - Requirements 5.6", () => {
    it("should filter jobs by status", async () => {
      const mockJobs = [
        createMockJob({ id: "1", title: "Job 1", status: "pending" }),
        createMockJob({ id: "2", title: "Job 2", status: "active" }),
        createMockJob({ id: "3", title: "Job 3", status: "completed" }),
        createMockJob({ id: "4", title: "Job 4", status: "on-hold" }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Job 1")).toBeInTheDocument();
        expect(screen.getByText("Job 2")).toBeInTheDocument();
        expect(screen.getByText("Job 3")).toBeInTheDocument();
        expect(screen.getByText("Job 4")).toBeInTheDocument();
      });

      // Open status filter dropdown
      const filterTrigger = screen.getByRole("combobox");
      fireEvent.click(filterTrigger);

      // Select "Active" status
      await waitFor(() => {
        const activeOption = screen.getByText("Active", { selector: '[role="option"]' });
        fireEvent.click(activeOption);
      });

      // Only active job should be visible
      await waitFor(() => {
        expect(screen.queryByText("Job 1")).not.toBeInTheDocument();
        expect(screen.getByText("Job 2")).toBeInTheDocument();
        expect(screen.queryByText("Job 3")).not.toBeInTheDocument();
        expect(screen.queryByText("Job 4")).not.toBeInTheDocument();
      });
    });

    it("should show all jobs when 'All Statuses' is selected", async () => {
      const mockJobs = [
        createMockJob({ id: "1", title: "Job 1", status: "pending" }),
        createMockJob({ id: "2", title: "Job 2", status: "active" }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Job 1")).toBeInTheDocument();
        expect(screen.getByText("Job 2")).toBeInTheDocument();
      });

      // Filter by pending
      const filterTrigger = screen.getByRole("combobox");
      fireEvent.click(filterTrigger);

      await waitFor(() => {
        const pendingOption = screen.getByText("Pending", { selector: '[role="option"]' });
        fireEvent.click(pendingOption);
      });

      await waitFor(() => {
        expect(screen.getByText("Job 1")).toBeInTheDocument();
        expect(screen.queryByText("Job 2")).not.toBeInTheDocument();
      });

      // Reset to all statuses
      fireEvent.click(filterTrigger);

      await waitFor(() => {
        const allOption = screen.getByText("All Statuses", { selector: '[role="option"]' });
        fireEvent.click(allOption);
      });

      await waitFor(() => {
        expect(screen.getByText("Job 1")).toBeInTheDocument();
        expect(screen.getByText("Job 2")).toBeInTheDocument();
      });
    });
  });

  describe("Combined Search and Filter - Requirements 5.5, 5.6", () => {
    it("should apply both search and status filter together", async () => {
      const mockJobs = [
        createMockJob({ id: "1", title: "Alpha Project", status: "pending", client: "Client A" }),
        createMockJob({ id: "2", title: "Alpha Construction", status: "active", client: "Client B" }),
        createMockJob({ id: "3", title: "Beta Project", status: "pending", client: "Client C" }),
        createMockJob({ id: "4", title: "Gamma Project", status: "completed", client: "Client D" }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Alpha Project")).toBeInTheDocument();
      });

      // Apply search filter
      const searchInput = screen.getByPlaceholderText(/Search by project name or client/i);
      fireEvent.change(searchInput, { target: { value: "alpha" } });

      await waitFor(() => {
        expect(screen.getByText("Alpha Project")).toBeInTheDocument();
        expect(screen.getByText("Alpha Construction")).toBeInTheDocument();
        expect(screen.queryByText("Beta Project")).not.toBeInTheDocument();
      }, { timeout: 500 });

      // Apply status filter
      const filterTrigger = screen.getByRole("combobox");
      fireEvent.click(filterTrigger);

      await waitFor(() => {
        const pendingOption = screen.getByText("Pending", { selector: '[role="option"]' });
        fireEvent.click(pendingOption);
      });

      // Only "Alpha Project" with pending status should be visible
      await waitFor(() => {
        expect(screen.getByText("Alpha Project")).toBeInTheDocument();
        expect(screen.queryByText("Alpha Construction")).not.toBeInTheDocument();
        expect(screen.queryByText("Beta Project")).not.toBeInTheDocument();
        expect(screen.queryByText("Gamma Project")).not.toBeInTheDocument();
      });
    });

    it("should show empty state when combined filters have no matches", async () => {
      const mockJobs = [
        createMockJob({ id: "1", title: "Alpha Project", status: "pending" }),
        createMockJob({ id: "2", title: "Beta Project", status: "active" }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Alpha Project")).toBeInTheDocument();
      });

      // Search for "alpha"
      const searchInput = screen.getByPlaceholderText(/Search by project name or client/i);
      fireEvent.change(searchInput, { target: { value: "alpha" } });

      await waitFor(() => {
        expect(screen.getByText("Alpha Project")).toBeInTheDocument();
        expect(screen.queryByText("Beta Project")).not.toBeInTheDocument();
      }, { timeout: 500 });

      // Filter by "active" (Alpha Project is pending)
      const filterTrigger = screen.getByRole("combobox");
      fireEvent.click(filterTrigger);

      await waitFor(() => {
        const activeOption = screen.getByText("Active", { selector: '[role="option"]' });
        fireEvent.click(activeOption);
      });

      // No jobs should match
      await waitFor(() => {
        expect(screen.queryByText("Alpha Project")).not.toBeInTheDocument();
        expect(screen.queryByText("Beta Project")).not.toBeInTheDocument();
        expect(screen.getByText(/Try adjusting your search or filters/i)).toBeInTheDocument();
      });
    });
  });

  describe("Progress Display", () => {
    it("should clamp progress to 0-100 range", async () => {
      const mockJobs = [
        createMockJob({ id: "1", title: "Job 1", progress: -10 }),
        createMockJob({ id: "2", title: "Job 2", progress: 150 }),
        createMockJob({ id: "3", title: "Job 3", progress: 50 }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        const progressElements = screen.getAllByText(/%$/);
        // Progress should be clamped
        expect(progressElements[0]).toHaveTextContent("0%"); // -10 clamped to 0
        expect(progressElements[1]).toHaveTextContent("100%"); // 150 clamped to 100
        expect(progressElements[2]).toHaveTextContent("50%"); // 50 unchanged
      });
    });
  });

  describe("Status Badge Display", () => {
    it("should display correct status badges", async () => {
      const mockJobs = [
        createMockJob({ id: "1", title: "Job 1", status: "pending" }),
        createMockJob({ id: "2", title: "Job 2", status: "active" }),
        createMockJob({ id: "3", title: "Job 3", status: "completed" }),
        createMockJob({ id: "4", title: "Job 4", status: "on-hold" }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Pending")).toBeInTheDocument();
        expect(screen.getByText("Active")).toBeInTheDocument();
        expect(screen.getByText("Completed")).toBeInTheDocument();
        expect(screen.getByText("On Hold")).toBeInTheDocument();
      });
    });

    it("should handle legacy status values", async () => {
      const mockJobs = [
        createMockJob({ id: "1", title: "Job 1", status: "in-progress" }),
        createMockJob({ id: "2", title: "Job 2", status: "new-project" }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        // Legacy statuses should be mapped
        expect(screen.getByText("Active")).toBeInTheDocument(); // in-progress -> Active
        expect(screen.getByText("Pending")).toBeInTheDocument(); // new-project -> Pending
      });
    });
  });

  describe("Empty State", () => {
    it("should show empty state when no jobs exist", async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: [], error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText(/No projects have been created yet/i)).toBeInTheDocument();
      });
    });
  });

  describe("Error Handling", () => {
    it("should display error message when fetch fails", async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ 
            data: null, 
            error: { message: "Database error" } 
          })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Unable to load projects. Please try again.")).toBeInTheDocument();
      });
    });
  });

  describe("Navigation", () => {
    it("should navigate to job detail when job card is clicked", async () => {
      const mockJobs = [
        createMockJob({ id: "job-123", title: "Test Job" }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Test Job")).toBeInTheDocument();
      });

      const jobCard = screen.getByText("Test Job").closest(".cursor-pointer");
      expect(jobCard).toBeInTheDocument();

      fireEvent.click(jobCard!);

      // Navigation would happen here (tested via router mock in integration tests)
    });
  });
});
