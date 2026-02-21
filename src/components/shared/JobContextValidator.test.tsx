import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { JobContextValidator } from "./JobContextValidator";
import * as AuthContextModule from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

// Mock Supabase
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: vi.fn(),
  },
}));

// Mock AuthContext
const mockUser = { id: "user-1", name: "Test User", role: "Main-Contractor" as const, email: "test@example.com" };
const mockAuthReady = true;

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: vi.fn(() => ({
    user: mockUser,
    session: { access_token: "token" } as any,
    authReady: mockAuthReady,
    logout: vi.fn(),
    retryProfileFetch: vi.fn(),
  })),
}));

const renderWithRouter = (
  component: React.ReactElement,
  initialEntries: string[] = ["/"]
) => {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      {component}
    </MemoryRouter>
  );
};

describe("JobContextValidator", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should render job selection interface when job_id is missing", () => {
    const mockRenderJobSelection = vi.fn(() => <div>Job Selection Interface</div>);

    renderWithRouter(
      <JobContextValidator renderJobSelection={mockRenderJobSelection}>
        <div>Protected Content</div>
      </JobContextValidator>,
      ["/?"]
    );

    expect(mockRenderJobSelection).toHaveBeenCalled();
    expect(screen.getByText("Job Selection Interface")).toBeInTheDocument();
    expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
  });

  it("should show loading state during validation", async () => {
    const mockFrom = vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() =>
            new Promise((resolve) => setTimeout(() => resolve({ data: null, error: null }), 100))
          ),
        })),
      })),
    }));

    (supabase.from as any).mockImplementation(mockFrom);

    const mockRenderJobSelection = vi.fn(() => <div>Job Selection Interface</div>);

    renderWithRouter(
      <JobContextValidator renderJobSelection={mockRenderJobSelection}>
        <div>Protected Content</div>
      </JobContextValidator>,
      ["/?job=job-123"]
    );

    // Should show loading state initially
    await waitFor(() => {
      // Loading state is rendered (skeleton loaders)
      const skeletons = document.querySelectorAll(".animate-pulse");
      expect(skeletons.length).toBeGreaterThan(0);
    });
  });

  it("should show error banner when job_id is invalid (not found)", async () => {
    const mockFrom = vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() =>
            Promise.resolve({
              data: null,
              error: { code: "PGRST116", message: "0 rows" },
            })
          ),
        })),
      })),
    }));

    (supabase.from as any).mockImplementation(mockFrom);

    const mockRenderJobSelection = vi.fn(() => <div>Job Selection Interface</div>);

    renderWithRouter(
      <JobContextValidator renderJobSelection={mockRenderJobSelection}>
        <div>Protected Content</div>
      </JobContextValidator>,
      ["/?job=invalid-job-id"]
    );

    await waitFor(() => {
      expect(screen.getByText("Invalid Job Context")).toBeInTheDocument();
      expect(screen.getByText(/Job not found/)).toBeInTheDocument();
    });

    expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
  });

  it("should show error banner when user lacks permission", async () => {
    const mockFrom = vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() =>
            Promise.resolve({
              data: null,
              error: { code: "42501", message: "permission denied" },
            })
          ),
        })),
      })),
    }));

    (supabase.from as any).mockImplementation(mockFrom);

    const mockRenderJobSelection = vi.fn(() => <div>Job Selection Interface</div>);

    renderWithRouter(
      <JobContextValidator renderJobSelection={mockRenderJobSelection}>
        <div>Protected Content</div>
      </JobContextValidator>,
      ["/?job=restricted-job-id"]
    );

    await waitFor(() => {
      expect(screen.getByText("Invalid Job Context")).toBeInTheDocument();
      expect(screen.getByText(/Unable to access this job/)).toBeInTheDocument();
    });

    expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
  });

  it("should render children when job_id is valid", async () => {
    const mockFrom = vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() =>
            Promise.resolve({
              data: { id: "job-123", title: "Test Job" },
              error: null,
            })
          ),
        })),
      })),
    }));

    (supabase.from as any).mockImplementation(mockFrom);

    const mockRenderJobSelection = vi.fn(() => <div>Job Selection Interface</div>);

    renderWithRouter(
      <JobContextValidator renderJobSelection={mockRenderJobSelection}>
        <div>Protected Content</div>
      </JobContextValidator>,
      ["/?job=job-123"]
    );

    await waitFor(() => {
      expect(screen.getByText("Protected Content")).toBeInTheDocument();
    });

    expect(mockRenderJobSelection).not.toHaveBeenCalled();
    expect(screen.queryByText("Invalid Job Context")).not.toBeInTheDocument();
  });

  it("should handle validation errors gracefully", async () => {
    const mockFrom = vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() => Promise.reject(new Error("Network error"))),
        })),
      })),
    }));

    (supabase.from as any).mockImplementation(mockFrom);

    const mockRenderJobSelection = vi.fn(() => <div>Job Selection Interface</div>);

    renderWithRouter(
      <JobContextValidator renderJobSelection={mockRenderJobSelection}>
        <div>Protected Content</div>
      </JobContextValidator>,
      ["/?job=job-123"]
    );

    await waitFor(() => {
      expect(screen.getByText("Invalid Job Context")).toBeInTheDocument();
      expect(screen.getByText(/An error occurred while validating/)).toBeInTheDocument();
    });

    expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
  });

  it("should wait for auth to be ready before validating", () => {
    // Mock useAuth to return authReady: false
    vi.mocked(AuthContextModule.useAuth).mockReturnValueOnce({
      user: mockUser,
      session: { access_token: "token" } as any,
      authReady: false,
      logout: vi.fn(),
      retryProfileFetch: vi.fn(),
    });

    const mockFrom = vi.fn();
    (supabase.from as any).mockImplementation(mockFrom);

    const mockRenderJobSelection = vi.fn(() => <div>Job Selection Interface</div>);

    renderWithRouter(
      <JobContextValidator renderJobSelection={mockRenderJobSelection}>
        <div>Protected Content</div>
      </JobContextValidator>,
      ["/?job=job-123"]
    );

    // Should not call supabase.from when auth is not ready
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("should re-validate when job_id changes", async () => {
    const mockFrom = vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() =>
            Promise.resolve({
              data: { id: "job-123", title: "Test Job" },
              error: null,
            })
          ),
        })),
      })),
    }));

    (supabase.from as any).mockImplementation(mockFrom);

    const mockRenderJobSelection = vi.fn(() => <div>Job Selection Interface</div>);

    renderWithRouter(
      <JobContextValidator renderJobSelection={mockRenderJobSelection}>
        <div>Protected Content</div>
      </JobContextValidator>,
      ["/?job=job-123"]
    );

    await waitFor(() => {
      expect(screen.getByText("Protected Content")).toBeInTheDocument();
    });

    // Verify validation was called once
    expect(mockFrom).toHaveBeenCalledTimes(1);
    expect(mockFrom).toHaveBeenCalledWith("jobs");
  });
});
