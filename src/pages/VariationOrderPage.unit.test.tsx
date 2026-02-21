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
    updateVariationOrder: vi.fn(),
  },
}));

const mockUseAuth = useAuth as ReturnType<typeof vi.fn>;

/**
 * Unit Tests for Variation Order Features
 * Task 9.10: Write unit tests for variation order features
 * 
 * Test Coverage:
 * - Creation form validation
 * - Review workflow
 * - Role-based access to actions
 * 
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9
 */

describe("VariationOrderPage - Unit Tests for Task 9.10", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Default auth state - Main-Contractor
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

    // Default job validation mock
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
  });

  describe("Creation Form Validation", () => {
    it("should validate that title is required", async () => {
      const { supabaseUtils } = await import("@/lib/supabase-utils");
      (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);
      (supabaseUtils.createVariationOrder as any) = vi.fn();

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

      // Fill only description and amount, leave title empty
      await waitFor(() => {
        expect(screen.getByLabelText(/Description/)).toBeInTheDocument();
      });
      
      const descriptionInput = screen.getByLabelText(/Description/);
      const amountInput = screen.getByLabelText(/Amount/);
      
      fireEvent.change(descriptionInput, { target: { value: "Test description" } });
      fireEvent.change(amountInput, { target: { value: "5000" } });

      // Submit form
      const submitButton = screen.getByText(/Create Variation Order/);
      fireEvent.click(submitButton);

      // Verify title validation error
      await waitFor(() => {
        expect(screen.getByText("Title is required")).toBeInTheDocument();
      });

      // Verify createVariationOrder was not called
      expect(supabaseUtils.createVariationOrder).not.toHaveBeenCalled();
    });

    it("should validate that description is required", async () => {
      const { supabaseUtils } = await import("@/lib/supabase-utils");
      (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);
      (supabaseUtils.createVariationOrder as any) = vi.fn();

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

      // Fill only title and amount, leave description empty
      await waitFor(() => {
        expect(screen.getByLabelText(/Title/)).toBeInTheDocument();
      });
      
      const titleInput = screen.getByLabelText(/Title/);
      const amountInput = screen.getByLabelText(/Amount/);
      
      fireEvent.change(titleInput, { target: { value: "Test VO" } });
      fireEvent.change(amountInput, { target: { value: "5000" } });

      // Submit form
      const submitButton = screen.getByText(/Create Variation Order/);
      fireEvent.click(submitButton);

      // Verify description validation error
      await waitFor(() => {
        expect(screen.getByText("Description is required")).toBeInTheDocument();
      });

      // Verify createVariationOrder was not called
      expect(supabaseUtils.createVariationOrder).not.toHaveBeenCalled();
    });

    it("should validate that amount is required", async () => {
      const { supabaseUtils } = await import("@/lib/supabase-utils");
      (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);
      (supabaseUtils.createVariationOrder as any) = vi.fn();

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

      // Fill only title and description, leave amount empty
      await waitFor(() => {
        expect(screen.getByLabelText(/Title/)).toBeInTheDocument();
      });
      
      const titleInput = screen.getByLabelText(/Title/);
      const descriptionInput = screen.getByLabelText(/Description/);
      
      fireEvent.change(titleInput, { target: { value: "Test VO" } });
      fireEvent.change(descriptionInput, { target: { value: "Test description" } });

      // Submit form
      const submitButton = screen.getByText(/Create Variation Order/);
      fireEvent.click(submitButton);

      // Verify amount validation error
      await waitFor(() => {
        expect(screen.getByText("Amount is required")).toBeInTheDocument();
      });

      // Verify createVariationOrder was not called
      expect(supabaseUtils.createVariationOrder).not.toHaveBeenCalled();
    });

    it("should validate that amount must be greater than 0", async () => {
      const { supabaseUtils } = await import("@/lib/supabase-utils");
      (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);
      (supabaseUtils.createVariationOrder as any) = vi.fn();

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

      // Fill form with amount = 0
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

      // Verify amount validation error
      await waitFor(() => {
        expect(screen.getByText("Amount must be greater than 0")).toBeInTheDocument();
      });

      // Verify createVariationOrder was not called
      expect(supabaseUtils.createVariationOrder).not.toHaveBeenCalled();
    });

    it("should reject negative amounts", async () => {
      const { supabaseUtils } = await import("@/lib/supabase-utils");
      (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);
      (supabaseUtils.createVariationOrder as any) = vi.fn();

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
      fireEvent.change(amountInput, { target: { value: "-500" } });

      // Submit form
      const submitButton = screen.getByText(/Create Variation Order/);
      fireEvent.click(submitButton);

      // Verify amount validation error
      await waitFor(() => {
        expect(screen.getByText("Amount must be greater than 0")).toBeInTheDocument();
      });

      // Verify createVariationOrder was not called
      expect(supabaseUtils.createVariationOrder).not.toHaveBeenCalled();
    });

    it("should accept valid form data and create variation order", async () => {
      const { supabaseUtils } = await import("@/lib/supabase-utils");
      (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);
      (supabaseUtils.createVariationOrder as any) = vi.fn().mockResolvedValue({
        id: "vo-1",
        title: "Valid VO",
        description: "Valid description",
        amount: 10000,
        requested_by: "user-1",
        status: "pending",
        job_id: "job-1",
      });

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
      
      fireEvent.change(titleInput, { target: { value: "Valid VO" } });
      fireEvent.change(descriptionInput, { target: { value: "Valid description" } });
      fireEvent.change(amountInput, { target: { value: "10000" } });

      // Submit form
      const submitButton = screen.getByText(/Create Variation Order/);
      fireEvent.click(submitButton);

      // Verify createVariationOrder was called with correct data
      await waitFor(() => {
        expect(supabaseUtils.createVariationOrder).toHaveBeenCalledWith({
          title: "Valid VO",
          description: "Valid description",
          amount: 10000,
          requested_by: "user-1",
          job_id: "job-1",
        });
      });
    });
  });

  describe("Review Workflow", () => {
    it("should allow Client to accept a pending variation order", async () => {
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
      });

      render(
        <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
          <VariationOrderPage />
        </MemoryRouter>
      );

      // Click Accept button
      await waitFor(() => {
        expect(screen.getByText("Accept")).toBeInTheDocument();
      });
      
      fireEvent.click(screen.getByText("Accept"));

      // Confirm acceptance in modal
      await waitFor(() => {
        expect(screen.getByText("Accept Variation Order?")).toBeInTheDocument();
      });

      const confirmButton = screen.getAllByText("Accept").find(btn => 
        btn.closest('[role="dialog"]')
      );
      fireEvent.click(confirmButton!);

      // Verify updateVariationOrder was called with correct data
      await waitFor(() => {
        expect(supabaseUtils.updateVariationOrder).toHaveBeenCalledWith("vo-1", {
          status: "accepted",
          reviewed_by: "client-1",
          review_comment: null,
        });
      });
    });

    it("should allow Client to decline a pending variation order", async () => {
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
      });

      render(
        <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
          <VariationOrderPage />
        </MemoryRouter>
      );

      // Click Decline button
      await waitFor(() => {
        expect(screen.getByText("Decline")).toBeInTheDocument();
      });
      
      fireEvent.click(screen.getByText("Decline"));

      // Confirm decline in modal
      await waitFor(() => {
        expect(screen.getByText("Decline Variation Order?")).toBeInTheDocument();
      });

      const confirmButton = screen.getAllByText("Decline").find(btn => 
        btn.closest('[role="dialog"]')
      );
      fireEvent.click(confirmButton!);

      // Verify updateVariationOrder was called with correct data
      await waitFor(() => {
        expect(supabaseUtils.updateVariationOrder).toHaveBeenCalledWith("vo-1", {
          status: "rejected",
          reviewed_by: "client-1",
          review_comment: null,
        });
      });
    });

    it("should allow Client to add a comment when accepting", async () => {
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
        review_comment: "Looks good to proceed",
      });

      render(
        <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
          <VariationOrderPage />
        </MemoryRouter>
      );

      // Click Accept button
      await waitFor(() => {
        expect(screen.getByText("Accept")).toBeInTheDocument();
      });
      
      fireEvent.click(screen.getByText("Accept"));

      // Add comment
      await waitFor(() => {
        expect(screen.getByLabelText(/Comment/)).toBeInTheDocument();
      });
      
      const commentField = screen.getByLabelText(/Comment/);
      fireEvent.change(commentField, { target: { value: "Looks good to proceed" } });

      // Confirm acceptance
      const confirmButton = screen.getAllByText("Accept").find(btn => 
        btn.closest('[role="dialog"]')
      );
      fireEvent.click(confirmButton!);

      // Verify updateVariationOrder was called with comment
      await waitFor(() => {
        expect(supabaseUtils.updateVariationOrder).toHaveBeenCalledWith("vo-1", {
          status: "accepted",
          reviewed_by: "client-1",
          review_comment: "Looks good to proceed",
        });
      });
    });

    it("should allow Client to add a comment when declining", async () => {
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
        review_comment: "Budget constraints",
      });

      render(
        <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
          <VariationOrderPage />
        </MemoryRouter>
      );

      // Click Decline button
      await waitFor(() => {
        expect(screen.getByText("Decline")).toBeInTheDocument();
      });
      
      fireEvent.click(screen.getByText("Decline"));

      // Add comment
      await waitFor(() => {
        expect(screen.getByLabelText(/Comment/)).toBeInTheDocument();
      });
      
      const commentField = screen.getByLabelText(/Comment/);
      fireEvent.change(commentField, { target: { value: "Budget constraints" } });

      // Confirm decline
      const confirmButton = screen.getAllByText("Decline").find(btn => 
        btn.closest('[role="dialog"]')
      );
      fireEvent.click(confirmButton!);

      // Verify updateVariationOrder was called with comment
      await waitFor(() => {
        expect(supabaseUtils.updateVariationOrder).toHaveBeenCalledWith("vo-1", {
          status: "rejected",
          reviewed_by: "client-1",
          review_comment: "Budget constraints",
        });
      });
    });

    it("should not show Accept/Decline buttons for already reviewed orders", async () => {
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
        review_comment: "Approved",
        created_at: "2024-01-15T10:00:00Z",
        updated_at: "2024-01-16T10:00:00Z",
        job: { title: "Test Job", client: "Test Client" },
        requested_by_user: { name: "John Contractor", role: "Main-Contractor" },
        reviewed_by_user: { name: "Client User", role: "Client" },
      };

      const { supabaseUtils } = await import("@/lib/supabase-utils");
      (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([mockOrder]);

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
  });

  describe("Role-Based Access to Actions", () => {
    it("should show New Order button only for Main-Contractor", async () => {
      mockUseAuth.mockReturnValue({
        user: {
          id: "user-1",
          name: "Main Contractor",
          role: "Main-Contractor",
        },
        authReady: true,
        session: {},
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const { supabaseUtils } = await import("@/lib/supabase-utils");
      (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);

      render(
        <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
          <VariationOrderPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("New Order")).toBeInTheDocument();
      });
    });

    it("should not show New Order button for Client", async () => {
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

      const { supabaseUtils } = await import("@/lib/supabase-utils");
      (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);

      render(
        <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
          <VariationOrderPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Variation Orders")).toBeInTheDocument();
        expect(screen.queryByText("New Order")).not.toBeInTheDocument();
      });
    });

    it("should not show New Order button for Sub-Contractor", async () => {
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

      const { supabaseUtils } = await import("@/lib/supabase-utils");
      (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);

      render(
        <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
          <VariationOrderPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Variation Orders")).toBeInTheDocument();
        expect(screen.queryByText("New Order")).not.toBeInTheDocument();
      });
    });

    it("should not show New Order button for Project Coordinator", async () => {
      mockUseAuth.mockReturnValue({
        user: {
          id: "coord-1",
          name: "Coordinator User",
          role: "Project Coordinator",
        },
        authReady: true,
        session: {},
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const { supabaseUtils } = await import("@/lib/supabase-utils");
      (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);

      render(
        <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
          <VariationOrderPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Variation Orders")).toBeInTheDocument();
        expect(screen.queryByText("New Order")).not.toBeInTheDocument();
      });
    });

    it("should show Accept/Decline buttons only for Client on pending orders", async () => {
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

    it("should not show Accept/Decline buttons for Main-Contractor", async () => {
      mockUseAuth.mockReturnValue({
        user: {
          id: "user-1",
          name: "Main Contractor",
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

      render(
        <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
          <VariationOrderPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Pending Order")).toBeInTheDocument();
        expect(screen.queryByText("Accept")).not.toBeInTheDocument();
        expect(screen.queryByText("Decline")).not.toBeInTheDocument();
        // Main-Contractor should see Edit and Delete buttons instead
        expect(screen.getByText("Edit")).toBeInTheDocument();
        expect(screen.getByText("Delete")).toBeInTheDocument();
      });
    });

    it("should not show Accept/Decline buttons for Sub-Contractor", async () => {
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

      render(
        <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
          <VariationOrderPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Pending Order")).toBeInTheDocument();
        expect(screen.queryByText("Accept")).not.toBeInTheDocument();
        expect(screen.queryByText("Decline")).not.toBeInTheDocument();
        // Sub-Contractor should have read-only view
        expect(screen.queryByText("Edit")).not.toBeInTheDocument();
        expect(screen.queryByText("Delete")).not.toBeInTheDocument();
      });
    });

    it("should not show Accept/Decline buttons for Project Coordinator", async () => {
      mockUseAuth.mockReturnValue({
        user: {
          id: "coord-1",
          name: "Coordinator User",
          role: "Project Coordinator",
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

      render(
        <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
          <VariationOrderPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Pending Order")).toBeInTheDocument();
        expect(screen.queryByText("Accept")).not.toBeInTheDocument();
        expect(screen.queryByText("Decline")).not.toBeInTheDocument();
        // Project Coordinator should have read-only view
        expect(screen.queryByText("Edit")).not.toBeInTheDocument();
        expect(screen.queryByText("Delete")).not.toBeInTheDocument();
      });
    });

    it("should show Edit and Delete buttons only for Main-Contractor", async () => {
      mockUseAuth.mockReturnValue({
        user: {
          id: "user-1",
          name: "Main Contractor",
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
        title: "Test Order",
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

      render(
        <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
          <VariationOrderPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Test Order")).toBeInTheDocument();
        expect(screen.getByText("Edit")).toBeInTheDocument();
        expect(screen.getByText("Delete")).toBeInTheDocument();
      });
    });

    it("should display read-only message for Sub-Contractor and Project Coordinator", async () => {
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

      const { supabaseUtils } = await import("@/lib/supabase-utils");
      (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);

      render(
        <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
          <VariationOrderPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("View project variation orders and their status")).toBeInTheDocument();
      });
    });

    it("should display management message for Main-Contractor and Client", async () => {
      mockUseAuth.mockReturnValue({
        user: {
          id: "user-1",
          name: "Main Contractor",
          role: "Main-Contractor",
        },
        authReady: true,
        session: {},
        logout: vi.fn(),
        retryProfileFetch: vi.fn(),
      });

      const { supabaseUtils } = await import("@/lib/supabase-utils");
      (supabaseUtils.fetchVariationOrders as any).mockResolvedValue([]);

      render(
        <MemoryRouter initialEntries={["/variation-orders?job=job-1"]}>
          <VariationOrderPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Manage project variation orders and requests")).toBeInTheDocument();
      });
    });
  });
});
