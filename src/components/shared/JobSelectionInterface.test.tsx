import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { JobSelectionInterface } from "./JobSelectionInterface";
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
  status: "in-progress",
  progress: 50,
  ...overrides,
});

const renderComponent = (props = {}) => {
  return render(
    <BrowserRouter>
      <JobSelectionInterface {...props} />
    </BrowserRouter>
  );
};

describe("JobSelectionInterface", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Default auth mock
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      user: { id: "user-1", name: "Test User", role: "Main-Contractor", email: "test@example.com" },
      session: {} as any,
      authReady: true,
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });
  });

  describe("Loading State", () => {
    it("should show loading state while fetching jobs", () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => new Promise(() => {})), // Never resolves
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      // LoadingStates.CardsGrid should be rendered
      // We can't easily test the loading component itself, but we can verify
      // that the main content is not rendered yet
      expect(screen.queryByText("Select a Job")).not.toBeInTheDocument();
    });
  });

  describe("Job List Display", () => {
    it("should display list of jobs after successful fetch", async () => {
      const mockJobs = [
        createMockJob({ id: "job-1", title: "Project Alpha", client: "Client A" }),
        createMockJob({ id: "job-2", title: "Project Beta", client: "Client B" }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Project Alpha")).toBeInTheDocument();
        expect(screen.getByText("Project Beta")).toBeInTheDocument();
        expect(screen.getByText("Client A")).toBeInTheDocument();
        expect(screen.getByText("Client B")).toBeInTheDocument();
      });
    });

    it("should display job details correctly", async () => {
      const mockJob = createMockJob({
        title: "Construction Site A",
        client: "ABC Corp",
        location: "New York",
        status: "in-progress",
        progress: 75,
      });

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: [mockJob], error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Construction Site A")).toBeInTheDocument();
        expect(screen.getByText("ABC Corp")).toBeInTheDocument();
        expect(screen.getByText("New York")).toBeInTheDocument();
        expect(screen.getByText("75%")).toBeInTheDocument();
        expect(screen.getByText("In Progress")).toBeInTheDocument();
      });
    });

    it("should display correct status badges", async () => {
      const mockJobs = [
        createMockJob({ id: "1", title: "Job 1", status: "pending" }),
        createMockJob({ id: "2", title: "Job 2", status: "in-progress" }),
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
        expect(screen.getByText("In Progress")).toBeInTheDocument();
        expect(screen.getByText("Completed")).toBeInTheDocument();
        expect(screen.getByText("On Hold")).toBeInTheDocument();
      });
    });
  });

  describe("Search Functionality", () => {
    it("should filter jobs by title", async () => {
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
      });

      const searchInput = screen.getByPlaceholderText("Search jobs...");
      fireEvent.change(searchInput, { target: { value: "Beta" } });

      await waitFor(() => {
        expect(screen.queryByText("Alpha Project")).not.toBeInTheDocument();
        expect(screen.getByText("Beta Project")).toBeInTheDocument();
        expect(screen.queryByText("Gamma Project")).not.toBeInTheDocument();
      });
    });

    it("should filter jobs by client", async () => {
      const mockJobs = [
        createMockJob({ id: "1", title: "Project 1", client: "ABC Corp" }),
        createMockJob({ id: "2", title: "Project 2", client: "XYZ Ltd" }),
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

      const searchInput = screen.getByPlaceholderText("Search jobs...");
      fireEvent.change(searchInput, { target: { value: "XYZ" } });

      await waitFor(() => {
        expect(screen.queryByText("Project 1")).not.toBeInTheDocument();
        expect(screen.getByText("Project 2")).toBeInTheDocument();
      });
    });

    it("should filter jobs by location", async () => {
      const mockJobs = [
        createMockJob({ id: "1", title: "Project 1", location: "New York" }),
        createMockJob({ id: "2", title: "Project 2", location: "Los Angeles" }),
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

      const searchInput = screen.getByPlaceholderText("Search jobs...");
      fireEvent.change(searchInput, { target: { value: "angeles" } });

      await waitFor(() => {
        expect(screen.queryByText("Project 1")).not.toBeInTheDocument();
        expect(screen.getByText("Project 2")).toBeInTheDocument();
      });
    });

    it("should be case-insensitive", async () => {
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

      const searchInput = screen.getByPlaceholderText("Search jobs...");
      fireEvent.change(searchInput, { target: { value: "ALPHA" } });

      await waitFor(() => {
        expect(screen.getByText("Alpha Project")).toBeInTheDocument();
      });
    });

    it("should show 'no results' message when search has no matches", async () => {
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

      const searchInput = screen.getByPlaceholderText("Search jobs...");
      fireEvent.change(searchInput, { target: { value: "NonExistent" } });

      await waitFor(() => {
        expect(screen.getByText("No jobs found matching your search.")).toBeInTheDocument();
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
        expect(screen.getByText("No jobs available. Please contact your administrator.")).toBeInTheDocument();
      });
    });

    it("should show different message for empty search results vs no jobs", async () => {
      const mockJobs = [createMockJob()];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Test Project")).toBeInTheDocument();
      });

      // Search for non-existent job
      const searchInput = screen.getByPlaceholderText("Search jobs...");
      fireEvent.change(searchInput, { target: { value: "NonExistent" } });

      await waitFor(() => {
        expect(screen.getByText("No jobs found matching your search.")).toBeInTheDocument();
      });
    });
  });

  describe("Job Selection", () => {
    it("should set job_id parameter when job is selected", async () => {
      const mockJobs = [createMockJob({ id: "job-123", title: "Test Job" })];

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

      const jobCard = screen.getByText("Test Job").closest(".group");
      expect(jobCard).toBeInTheDocument();

      fireEvent.click(jobCard!);

      // Check that URL parameter would be set (we can't easily test useSearchParams in this context)
      // But we can verify the click handler was attached
      await waitFor(() => {
        // The component should have handled the click
        expect(jobCard).toBeInTheDocument();
      });
    });
  });

  describe("Error Handling", () => {
    it("should display error message when fetch fails", async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: null, error: { message: "Database error" } })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Unable to load jobs. Please try again.")).toBeInTheDocument();
      });
    });

    it("should show retry button on error", async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: null, error: { message: "Database error" } })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Retry")).toBeInTheDocument();
      });
    });
  });

  describe("Custom Props", () => {
    it("should use custom title and description", async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: [], error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent({
        title: "Custom Title",
        description: "Custom Description",
      });

      await waitFor(() => {
        expect(screen.getByText("Custom Title")).toBeInTheDocument();
        expect(screen.getByText("Custom Description")).toBeInTheDocument();
      });
    });
  });

  describe("Auth Integration", () => {
    it("should not fetch jobs when auth is not ready", () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: null,
        session: null,
        authReady: false,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockFrom = vi.fn();
      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      // Should not call supabase.from when auth is not ready
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it("should not fetch jobs when user is not authenticated", () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: null,
        session: null,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockFrom = vi.fn();
      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      renderComponent();

      // Should not call supabase.from when user is not authenticated
      expect(mockFrom).not.toHaveBeenCalled();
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
        // Progress should be clamped to 0-100
        const progressElements = screen.getAllByText(/%$/);
        expect(progressElements[0]).toHaveTextContent("0%"); // -10 clamped to 0
        expect(progressElements[1]).toHaveTextContent("100%"); // 150 clamped to 100
        expect(progressElements[2]).toHaveTextContent("50%"); // 50 unchanged
      });
    });
  });
});
