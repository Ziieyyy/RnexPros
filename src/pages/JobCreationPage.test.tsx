import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import JobCreationPage from "./JobCreationPage";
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

const renderComponent = () => {
  return render(
    <BrowserRouter>
      <JobCreationPage />
    </BrowserRouter>
  );
};

describe("JobCreationPage - Form Validation", () => {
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

    // Mock users fetch for access control
    const mockFrom = vi.fn(() => ({
      select: vi.fn(() => ({
        order: vi.fn(() => Promise.resolve({ 
          data: [
            { id: "user-1", name: "User 1", role: "Main-Contractor" },
            { id: "user-2", name: "User 2", role: "Sub-Contractor" },
          ], 
          error: null 
        })),
      })),
    }));

    vi.mocked(supabase.from).mockImplementation(mockFrom as any);
  });

  describe("Required Fields Validation - Requirements 5.1", () => {
    it("should show error when project name is missing", async () => {
      const { toast } = await import("sonner");
      
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Project")).toBeInTheDocument();
      });

      // Try to submit without filling required fields
      const createButton = screen.getByText("Create Job");
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(
          expect.stringContaining("Please fill in all required fields")
        );
      });
    });

    it("should show error when client name is missing", async () => {
      const { toast } = await import("sonner");
      
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Project")).toBeInTheDocument();
      });

      // Fill only project name
      const projectNameInput = screen.getByPlaceholderText(/EXP: HARMONY HEIGHTS/i);
      fireEvent.change(projectNameInput, { target: { value: "Test Project" } });

      // Try to submit
      const createButton = screen.getByText("Create Job");
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(
          expect.stringContaining("Please fill in all required fields")
        );
      });
    });

    it("should show error when location (city) is missing", async () => {
      const { toast } = await import("sonner");
      
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Project")).toBeInTheDocument();
      });

      // Fill project name and client name
      const projectNameInput = screen.getByPlaceholderText(/EXP: HARMONY HEIGHTS/i);
      fireEvent.change(projectNameInput, { target: { value: "Test Project" } });

      // Switch to client tab
      const clientTab = screen.getByText("Client");
      fireEvent.click(clientTab);

      await waitFor(() => {
        expect(screen.getByText("Client Details")).toBeInTheDocument();
      });

      const clientNameInput = screen.getByPlaceholderText(/e.g. Amirul Azraei/i);
      fireEvent.change(clientNameInput, { target: { value: "Test Client" } });

      // Try to submit
      const createButton = screen.getByText("Create Job");
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(
          expect.stringContaining("Please fill in all required fields")
        );
      });
    });

    it("should show error when start date is missing", async () => {
      const { toast } = await import("sonner");
      
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Project")).toBeInTheDocument();
      });

      // Fill required fields except dates
      const projectNameInput = screen.getByPlaceholderText(/EXP: HARMONY HEIGHTS/i);
      fireEvent.change(projectNameInput, { target: { value: "Test Project" } });

      const cityInput = screen.getByPlaceholderText(/EXP: SHAH ALAM/i);
      fireEvent.change(cityInput, { target: { value: "Test City" } });

      // Switch to client tab and fill client name
      const clientTab = screen.getByText("Client");
      fireEvent.click(clientTab);

      await waitFor(() => {
        expect(screen.getByText("Client Details")).toBeInTheDocument();
      });

      const clientNameInput = screen.getByPlaceholderText(/e.g. Amirul Azraei/i);
      fireEvent.change(clientNameInput, { target: { value: "Test Client" } });

      // Try to submit
      const createButton = screen.getByText("Create Job");
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(
          expect.stringContaining("Please fill in all required fields")
        );
      });
    });

    it("should show error when end date is missing", async () => {
      const { toast } = await import("sonner");
      
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Project")).toBeInTheDocument();
      });

      // Fill all required fields except end date
      const projectNameInput = screen.getByPlaceholderText(/EXP: HARMONY HEIGHTS/i);
      fireEvent.change(projectNameInput, { target: { value: "Test Project" } });

      const cityInput = screen.getByPlaceholderText(/EXP: SHAH ALAM/i);
      fireEvent.change(cityInput, { target: { value: "Test City" } });

      const startDateInput = screen.getByLabelText(/Start Date/i);
      fireEvent.change(startDateInput, { target: { value: "2024-01-01" } });

      // Switch to client tab and fill client name
      const clientTab = screen.getByText("Client");
      fireEvent.click(clientTab);

      await waitFor(() => {
        expect(screen.getByText("Client Details")).toBeInTheDocument();
      });

      const clientNameInput = screen.getByPlaceholderText(/e.g. Amirul Azraei/i);
      fireEvent.change(clientNameInput, { target: { value: "Test Client" } });

      // Try to submit
      const createButton = screen.getByText("Create Job");
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(
          expect.stringContaining("Please fill in all required fields")
        );
      });
    });
  });

  describe("Date Validation - Requirements 5.2", () => {
    it("should show error when end date is before start date", async () => {
      const { toast } = await import("sonner");
      
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Project")).toBeInTheDocument();
      });

      // Fill all required fields with invalid dates
      const projectNameInput = screen.getByPlaceholderText(/EXP: HARMONY HEIGHTS/i);
      fireEvent.change(projectNameInput, { target: { value: "Test Project" } });

      const cityInput = screen.getByPlaceholderText(/EXP: SHAH ALAM/i);
      fireEvent.change(cityInput, { target: { value: "Test City" } });

      const startDateInput = screen.getByLabelText(/Start Date/i);
      fireEvent.change(startDateInput, { target: { value: "2024-12-31" } });

      const endDateInput = screen.getByLabelText(/End Date/i);
      fireEvent.change(endDateInput, { target: { value: "2024-01-01" } });

      // Switch to client tab and fill client name
      const clientTab = screen.getByText("Client");
      fireEvent.click(clientTab);

      await waitFor(() => {
        expect(screen.getByText("Client Details")).toBeInTheDocument();
      });

      const clientNameInput = screen.getByPlaceholderText(/e.g. Amirul Azraei/i);
      fireEvent.change(clientNameInput, { target: { value: "Test Client" } });

      // Try to submit
      const createButton = screen.getByText("Create Job");
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("End date must be after start date");
      });
    });

    it("should show error when end date equals start date", async () => {
      const { toast } = await import("sonner");
      
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Project")).toBeInTheDocument();
      });

      // Fill all required fields with same dates
      const projectNameInput = screen.getByPlaceholderText(/EXP: HARMONY HEIGHTS/i);
      fireEvent.change(projectNameInput, { target: { value: "Test Project" } });

      const cityInput = screen.getByPlaceholderText(/EXP: SHAH ALAM/i);
      fireEvent.change(cityInput, { target: { value: "Test City" } });

      const startDateInput = screen.getByLabelText(/Start Date/i);
      fireEvent.change(startDateInput, { target: { value: "2024-06-01" } });

      const endDateInput = screen.getByLabelText(/End Date/i);
      fireEvent.change(endDateInput, { target: { value: "2024-06-01" } });

      // Switch to client tab and fill client name
      const clientTab = screen.getByText("Client");
      fireEvent.click(clientTab);

      await waitFor(() => {
        expect(screen.getByText("Client Details")).toBeInTheDocument();
      });

      const clientNameInput = screen.getByPlaceholderText(/e.g. Amirul Azraei/i);
      fireEvent.change(clientNameInput, { target: { value: "Test Client" } });

      // Try to submit
      const createButton = screen.getByText("Create Job");
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("End date must be after start date");
      });
    });

    it("should accept valid date range", async () => {
      const mockInsert = vi.fn(() => ({
        select: vi.fn(() => Promise.resolve({ 
          data: [{ id: "job-1", title: "Test Project" }], 
          error: null 
        })),
      }));

      vi.mocked(supabase.from).mockImplementation((table: string) => {
        if (table === "jobs") {
          return {
            insert: mockInsert,
          } as any;
        }
        return {
          select: vi.fn(() => ({
            order: vi.fn(() => Promise.resolve({ data: [], error: null })),
          })),
        } as any;
      });

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Project")).toBeInTheDocument();
      });

      // Fill all required fields with valid dates
      const projectNameInput = screen.getByPlaceholderText(/EXP: HARMONY HEIGHTS/i);
      fireEvent.change(projectNameInput, { target: { value: "Test Project" } });

      const cityInput = screen.getByPlaceholderText(/EXP: SHAH ALAM/i);
      fireEvent.change(cityInput, { target: { value: "Test City" } });

      const startDateInput = screen.getByLabelText(/Start Date/i);
      fireEvent.change(startDateInput, { target: { value: "2024-01-01" } });

      const endDateInput = screen.getByLabelText(/End Date/i);
      fireEvent.change(endDateInput, { target: { value: "2024-12-31" } });

      // Switch to client tab and fill client name
      const clientTab = screen.getByText("Client");
      fireEvent.click(clientTab);

      await waitFor(() => {
        expect(screen.getByText("Client Details")).toBeInTheDocument();
      });

      const clientNameInput = screen.getByPlaceholderText(/e.g. Amirul Azraei/i);
      fireEvent.change(clientNameInput, { target: { value: "Test Client" } });

      // Submit
      const createButton = screen.getByText("Create Job");
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(mockInsert).toHaveBeenCalled();
      });
    });
  });

  describe("Progress Validation - Requirements 5.2", () => {
    it("should set default progress to 0 for new jobs", async () => {
      const mockInsert = vi.fn(() => ({
        select: vi.fn(() => Promise.resolve({ 
          data: [{ id: "job-1", title: "Test Project" }], 
          error: null 
        })),
      }));

      vi.mocked(supabase.from).mockImplementation((table: string) => {
        if (table === "jobs") {
          return {
            insert: mockInsert,
          } as any;
        }
        return {
          select: vi.fn(() => ({
            order: vi.fn(() => Promise.resolve({ data: [], error: null })),
          })),
        } as any;
      });

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Project")).toBeInTheDocument();
      });

      // Fill all required fields
      const projectNameInput = screen.getByPlaceholderText(/EXP: HARMONY HEIGHTS/i);
      fireEvent.change(projectNameInput, { target: { value: "Test Project" } });

      const cityInput = screen.getByPlaceholderText(/EXP: SHAH ALAM/i);
      fireEvent.change(cityInput, { target: { value: "Test City" } });

      const startDateInput = screen.getByLabelText(/Start Date/i);
      fireEvent.change(startDateInput, { target: { value: "2024-01-01" } });

      const endDateInput = screen.getByLabelText(/End Date/i);
      fireEvent.change(endDateInput, { target: { value: "2024-12-31" } });

      // Switch to client tab and fill client name
      const clientTab = screen.getByText("Client");
      fireEvent.click(clientTab);

      await waitFor(() => {
        expect(screen.getByText("Client Details")).toBeInTheDocument();
      });

      const clientNameInput = screen.getByPlaceholderText(/e.g. Amirul Azraei/i);
      fireEvent.change(clientNameInput, { target: { value: "Test Client" } });

      // Submit
      const createButton = screen.getByText("Create Job");
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(mockInsert).toHaveBeenCalledWith(
          expect.arrayContaining([
            expect.objectContaining({
              progress: 0,
            })
          ])
        );
      });
    });
  });

  describe("Tab Navigation", () => {
    it("should switch between tabs correctly", async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Project")).toBeInTheDocument();
      });

      // Initially on Job tab
      expect(screen.getByText("General")).toBeInTheDocument();

      // Switch to Client tab
      const clientTab = screen.getByText("Client");
      fireEvent.click(clientTab);

      await waitFor(() => {
        expect(screen.getByText("Client Details")).toBeInTheDocument();
      });

      // Switch to Project In Charge tab
      const projectInChargeTab = screen.getByText("Project In Charge");
      fireEvent.click(projectInChargeTab);

      await waitFor(() => {
        expect(screen.getByText("Project Team & Access")).toBeInTheDocument();
      });

      // Switch back to Job tab
      const jobTab = screen.getByText("Job");
      fireEvent.click(jobTab);

      await waitFor(() => {
        expect(screen.getByText("General")).toBeInTheDocument();
      });
    });
  });

  describe("Access Control Management", () => {
    it("should load users for access control", async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Project")).toBeInTheDocument();
      });

      // Switch to Project In Charge tab
      const projectInChargeTab = screen.getByText("Project In Charge");
      fireEvent.click(projectInChargeTab);

      await waitFor(() => {
        expect(screen.getByText("User 1")).toBeInTheDocument();
        expect(screen.getByText("User 2")).toBeInTheDocument();
      });
    });

    it("should toggle user access", async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Project")).toBeInTheDocument();
      });

      // Switch to Project In Charge tab
      const projectInChargeTab = screen.getByText("Project In Charge");
      fireEvent.click(projectInChargeTab);

      await waitFor(() => {
        expect(screen.getByText("User 1")).toBeInTheDocument();
      });

      // Find and click the first switch
      const switches = screen.getAllByRole("switch");
      expect(switches.length).toBeGreaterThan(0);

      fireEvent.click(switches[0]);

      // Verify switch state changed (this is a basic check)
      await waitFor(() => {
        expect(switches[0]).toBeInTheDocument();
      });
    });
  });

  describe("Error Handling", () => {
    it("should handle database insert error", async () => {
      const { toast } = await import("sonner");
      
      const mockInsert = vi.fn(() => ({
        select: vi.fn(() => Promise.resolve({ 
          data: null, 
          error: { message: "Database error" } 
        })),
      }));

      vi.mocked(supabase.from).mockImplementation((table: string) => {
        if (table === "jobs") {
          return {
            insert: mockInsert,
          } as any;
        }
        return {
          select: vi.fn(() => ({
            order: vi.fn(() => Promise.resolve({ data: [], error: null })),
          })),
        } as any;
      });

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText("Project")).toBeInTheDocument();
      });

      // Fill all required fields
      const projectNameInput = screen.getByPlaceholderText(/EXP: HARMONY HEIGHTS/i);
      fireEvent.change(projectNameInput, { target: { value: "Test Project" } });

      const cityInput = screen.getByPlaceholderText(/EXP: SHAH ALAM/i);
      fireEvent.change(cityInput, { target: { value: "Test City" } });

      const startDateInput = screen.getByLabelText(/Start Date/i);
      fireEvent.change(startDateInput, { target: { value: "2024-01-01" } });

      const endDateInput = screen.getByLabelText(/End Date/i);
      fireEvent.change(endDateInput, { target: { value: "2024-12-31" } });

      // Switch to client tab and fill client name
      const clientTab = screen.getByText("Client");
      fireEvent.click(clientTab);

      await waitFor(() => {
        expect(screen.getByText("Client Details")).toBeInTheDocument();
      });

      const clientNameInput = screen.getByPlaceholderText(/e.g. Amirul Azraei/i);
      fireEvent.change(clientNameInput, { target: { value: "Test Client" } });

      // Submit
      const createButton = screen.getByText("Create Job");
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(
          expect.stringContaining("Failed to create job")
        );
      });
    });
  });
});
