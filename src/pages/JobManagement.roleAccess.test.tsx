import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import JobListPage from "./JobListPage";
import JobCreationPage from "./JobCreationPage";
import JobDetailPage from "./JobDetailPage";
import * as AuthContextModule from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

// Mock dependencies
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: vi.fn(),
    storage: {
      from: vi.fn(),
    },
  },
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    warning: vi.fn(),
    success: vi.fn(),
  },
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
  created_at: "2024-01-01",
  access_control: [],
  ...overrides,
});

describe("Job Management - Role-Based Access Control", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("JobListPage - Create Job Button - Requirements 5.8", () => {
    it("should show 'Create Job' button for Main-Contractor", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-1", name: "Test User", role: "Main-Contractor", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: [], error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter>
          <JobListPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Create Job")).toBeInTheDocument();
      });
    });

    it("should NOT show 'Create Job' button for Project Coordinator", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-1", name: "Test User", role: "Project Coordinator", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: [], error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter>
          <JobListPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.queryByText("Create Job")).not.toBeInTheDocument();
      });
    });

    it("should NOT show 'Create Job' button for Sub-Contractor", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-1", name: "Test User", role: "Sub-Contractor", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: [], error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter>
          <JobListPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.queryByText("Create Job")).not.toBeInTheDocument();
      });
    });

    it("should NOT show 'Create Job' button for Client", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-1", name: "Test User", role: "Client", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: [], error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter>
          <JobListPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.queryByText("Create Job")).not.toBeInTheDocument();
      });
    });
  });

  describe("JobListPage - Job Visibility by Role", () => {
    it("should show all jobs for Main-Contractor", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-1", name: "Test User", role: "Main-Contractor", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockJobs = [
        createMockJob({ id: "1", title: "Job 1", access_control: [] }),
        createMockJob({ id: "2", title: "Job 2", access_control: [] }),
        createMockJob({ id: "3", title: "Job 3", access_control: [] }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter>
          <JobListPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Job 1")).toBeInTheDocument();
        expect(screen.getByText("Job 2")).toBeInTheDocument();
        expect(screen.getByText("Job 3")).toBeInTheDocument();
      });
    });

    it("should show only assigned jobs for non-Main-Contractor roles", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-2", name: "Test User", role: "Sub-Contractor", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockJobs = [
        createMockJob({ 
          id: "1", 
          title: "Job 1", 
          access_control: [{ id: "user-2", hasAccess: true }] 
        }),
        createMockJob({ 
          id: "2", 
          title: "Job 2", 
          access_control: [{ id: "user-3", hasAccess: true }] 
        }),
        createMockJob({ 
          id: "3", 
          title: "Job 3", 
          access_control: [{ id: "user-2", hasAccess: true }] 
        }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter>
          <JobListPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        // Should only see jobs where user has access
        expect(screen.getByText("Job 1")).toBeInTheDocument();
        expect(screen.queryByText("Job 2")).not.toBeInTheDocument();
        expect(screen.getByText("Job 3")).toBeInTheDocument();
      });
    });

    it("should show empty state for non-Main-Contractor with no assigned jobs", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-2", name: "Test User", role: "Sub-Contractor", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockJobs = [
        createMockJob({ 
          id: "1", 
          title: "Job 1", 
          access_control: [{ id: "user-3", hasAccess: true }] 
        }),
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: mockJobs, error: null })),
        })),
      }));

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter>
          <JobListPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.queryByText("Job 1")).not.toBeInTheDocument();
        expect(screen.getByText(/No projects have been created yet/i)).toBeInTheDocument();
      });
    });
  });

  describe("JobDetailPage - Edit Job Button - Requirements 5.8", () => {
    it("should show 'Edit Job' button for Main-Contractor", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-1", name: "Test User", role: "Main-Contractor", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockJob = createMockJob();

      const mockFrom = vi.fn((table: string) => {
        if (table === "jobs") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: mockJob, error: null })),
              })),
            })),
          };
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn(() => ({
                limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
              })),
            })),
          })),
        };
      });

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter initialEntries={["/jobs/job-1"]}>
          <JobDetailPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Edit Job")).toBeInTheDocument();
      });
    });

    it("should NOT show 'Edit Job' button for Project Coordinator", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-1", name: "Test User", role: "Project Coordinator", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockJob = createMockJob();

      const mockFrom = vi.fn((table: string) => {
        if (table === "jobs") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: mockJob, error: null })),
              })),
            })),
          };
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn(() => ({
                limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
              })),
            })),
          })),
        };
      });

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter initialEntries={["/jobs/job-1"]}>
          <JobDetailPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Test Project")).toBeInTheDocument();
      });

      expect(screen.queryByText("Edit Job")).not.toBeInTheDocument();
    });

    it("should NOT show 'Edit Job' button for Sub-Contractor", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-1", name: "Test User", role: "Sub-Contractor", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockJob = createMockJob();

      const mockFrom = vi.fn((table: string) => {
        if (table === "jobs") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: mockJob, error: null })),
              })),
            })),
          };
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn(() => ({
                limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
              })),
            })),
          })),
        };
      });

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter initialEntries={["/jobs/job-1"]}>
          <JobDetailPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Test Project")).toBeInTheDocument();
      });

      expect(screen.queryByText("Edit Job")).not.toBeInTheDocument();
    });

    it("should NOT show 'Edit Job' button for Client", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-1", name: "Test User", role: "Client", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockJob = createMockJob();

      const mockFrom = vi.fn((table: string) => {
        if (table === "jobs") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: mockJob, error: null })),
              })),
            })),
          };
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn(() => ({
                limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
              })),
            })),
          })),
        };
      });

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter initialEntries={["/jobs/job-1"]}>
          <JobDetailPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Test Project")).toBeInTheDocument();
      });

      expect(screen.queryByText("Edit Job")).not.toBeInTheDocument();
    });
  });

  describe("JobDetailPage - Add Daily Log Button", () => {
    it("should show 'Add Log' button for Sub-Contractor", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-1", name: "Test User", role: "Sub-Contractor", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockJob = createMockJob();

      const mockFrom = vi.fn((table: string) => {
        if (table === "jobs") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: mockJob, error: null })),
              })),
            })),
          };
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn(() => ({
                limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
              })),
            })),
          })),
        };
      });

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter initialEntries={["/jobs/job-1"]}>
          <JobDetailPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Add Log")).toBeInTheDocument();
      });
    });

    it("should show 'Add Log' button for Project Coordinator", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-1", name: "Test User", role: "Project Coordinator", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockJob = createMockJob();

      const mockFrom = vi.fn((table: string) => {
        if (table === "jobs") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: mockJob, error: null })),
              })),
            })),
          };
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn(() => ({
                limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
              })),
            })),
          })),
        };
      });

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter initialEntries={["/jobs/job-1"]}>
          <JobDetailPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Add Log")).toBeInTheDocument();
      });
    });

    it("should NOT show 'Add Log' button for Main-Contractor", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-1", name: "Test User", role: "Main-Contractor", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockJob = createMockJob();

      const mockFrom = vi.fn((table: string) => {
        if (table === "jobs") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: mockJob, error: null })),
              })),
            })),
          };
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn(() => ({
                limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
              })),
            })),
          })),
        };
      });

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter initialEntries={["/jobs/job-1"]}>
          <JobDetailPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Test Project")).toBeInTheDocument();
      });

      expect(screen.queryByText("Add Log")).not.toBeInTheDocument();
    });

    it("should NOT show 'Add Log' button for Client", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-1", name: "Test User", role: "Client", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockJob = createMockJob();

      const mockFrom = vi.fn((table: string) => {
        if (table === "jobs") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: mockJob, error: null })),
              })),
            })),
          };
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn(() => ({
                limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
              })),
            })),
          })),
        };
      });

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter initialEntries={["/jobs/job-1"]}>
          <JobDetailPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Test Project")).toBeInTheDocument();
      });

      expect(screen.queryByText("Add Log")).not.toBeInTheDocument();
    });
  });

  describe("JobDetailPage - Create VO Button", () => {
    it("should show 'Create VO' button for Main-Contractor", async () => {
      vi.mocked(AuthContextModule.useAuth).mockReturnValue({
        user: { id: "user-1", name: "Test User", role: "Main-Contractor", email: "test@example.com" },
        session: {} as any,
        authReady: true,
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const mockJob = createMockJob();

      const mockFrom = vi.fn((table: string) => {
        if (table === "jobs") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: mockJob, error: null })),
              })),
            })),
          };
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn(() => ({
                limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
              })),
            })),
          })),
        };
      });

      vi.mocked(supabase.from).mockImplementation(mockFrom as any);

      render(
        <BrowserRouter initialEntries={["/jobs/job-1"]}>
          <JobDetailPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Create VO")).toBeInTheDocument();
      });
    });

    it("should NOT show 'Create VO' button for non-Main-Contractor roles", async () => {
      const roles = ["Project Coordinator", "Sub-Contractor", "Client"];

      for (const role of roles) {
        vi.clearAllMocks();

        vi.mocked(AuthContextModule.useAuth).mockReturnValue({
          user: { id: "user-1", name: "Test User", role: role as any, email: "test@example.com" },
          session: {} as any,
          authReady: true,
          logout: vi.fn(),
          retryProfileFetch: vi.fn(),
        });

        const mockJob = createMockJob();

        const mockFrom = vi.fn((table: string) => {
          if (table === "jobs") {
            return {
              select: vi.fn(() => ({
                eq: vi.fn(() => ({
                  single: vi.fn(() => Promise.resolve({ data: mockJob, error: null })),
                })),
              })),
            };
          }
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                order: vi.fn(() => ({
                  limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
                })),
              })),
            })),
          };
        });

        vi.mocked(supabase.from).mockImplementation(mockFrom as any);

        const { unmount } = render(
          <BrowserRouter initialEntries={["/jobs/job-1"]}>
            <JobDetailPage />
          </BrowserRouter>
        );

        await waitFor(() => {
          expect(screen.getByText("Test Project")).toBeInTheDocument();
        });

        expect(screen.queryByText("Create VO")).not.toBeInTheDocument();

        unmount();
      }
    });
  });
});
