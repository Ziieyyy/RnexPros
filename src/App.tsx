import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/shared/ProtectedRoute";
import { PublicRoute } from "@/components/shared/PublicRoute";
import { RoleProtectedRoute } from "@/components/shared/RoleProtectedRoute";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { SessionKeepAlive } from "@/components/shared/SessionKeepAlive";

// Auth Pages
import LoginPage from "./pages/auth/LoginPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import VerifyEmailPage from "./pages/auth/VerifyEmailPage";

// App Pages
import DashboardPage from "./pages/DashboardPage";
import JobListPage from "./pages/JobListPage";
import JobDetailPage from "./pages/JobDetailPage";
import DailyLogDetailPage from "./pages/DailyLogDetailPage";
import AddDailyLogPage from "./pages/AddDailyLogPage";
import NotificationsPage from "./pages/NotificationsPage";
import ProfilePage from "./pages/ProfilePage";
import VariationOrderPage from "./pages/VariationOrderPage";
import GanttChartPage from "./pages/GanttChartPage";
import JobCreationPage from "./pages/JobCreationPage";
import JobEditPage from "./pages/JobEditPage";
import JobSelectionPage from "./pages/JobSelectionPage";
import UserManagementPage from "./pages/UserManagementPage";
import SchedulePage from "./pages/SchedulePage";
import ProjectGanttPage from "./pages/ProjectGanttPage";
import ProjectScheduleGanttPage from "./pages/ProjectScheduleGanttPage";
import DailyLogsPage from "./pages/DailyLogsPage";
import LegacyJobLogsRedirect from "./pages/LegacyJobLogsRedirect";
import ClientUpdatesPage from "./pages/ClientUpdatesPage";
// Error Pages
import NotFoundPage from "./pages/NotFoundPage";
import UnauthorizedPage from "./pages/UnauthorizedPage";

const queryClient = new QueryClient();

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SessionKeepAlive />
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              {/* ── Public Auth Routes (redirect to /dashboard if already logged in) ── */}
              <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
              {/* Registration is disabled — accounts are provisioned by admin */}
              <Route path="/register" element={<Navigate to="/login" replace />} />
              <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
              {/* verify-email is intentionally outside PublicRoute — handles Supabase email callback */}
              <Route path="/verify-email" element={<VerifyEmailPage />} />

              {/* App Routes with Layout - Protected */}
              <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/jobs" element={<JobListPage />} />
                <Route path="/jobs/:jobId" element={<JobDetailPage />} />
                <Route path="/jobs/:jobId/logs" element={<LegacyJobLogsRedirect />} />
                <Route path="/jobs/:jobId/logs/add" element={<AddDailyLogPage />} />

                {/* Job Selection Routes */}
                <Route path="/daily-logs" element={<DailyLogsPage />} />
                <Route path="/schedules" element={<SchedulePage />} />
                <Route path="/gantt" element={<GanttChartPage />} />
                <Route path="/gantt/project/:projectId" element={<ProjectGanttPage />} />
                <Route path="/gantt/schedule/:projectId" element={<ProjectScheduleGanttPage />} />
                <Route path="/variation-orders" element={<JobSelectionPage title="Variation Orders" description="Select a job to manage variation orders." basePath="/jobs/:id/variation-orders" />} />

                <Route path="/daily-logs/add" element={<Navigate to="/daily-logs" replace />} />
                <Route path="/daily-logs/:logId" element={<DailyLogDetailPage />} />

                <Route path="/jobs/:jobId/variation-orders" element={
                  <RoleProtectedRoute allowedRoles={['Main-Contractor', 'Client']}>
                    <VariationOrderPage />
                  </RoleProtectedRoute>
                } />
                <Route path="/jobs/:jobId/gantt-charts" element={
                  <RoleProtectedRoute allowedRoles={['Main-Contractor']}>
                    <GanttChartPage />
                  </RoleProtectedRoute>
                } />

                {/* User Management — Main-Contractor only */}
                <Route path="/users" element={
                  <RoleProtectedRoute allowedRoles={['Main-Contractor']}>
                    <UserManagementPage />
                  </RoleProtectedRoute>
                } />
                <Route path="/user-management" element={
                  <RoleProtectedRoute allowedRoles={['Main-Contractor']}>
                    <UserManagementPage />
                  </RoleProtectedRoute>
                } />

                <Route path="/jobs/create" element={
                  <RoleProtectedRoute allowedRoles={['Main-Contractor']}>
                    <JobCreationPage />
                  </RoleProtectedRoute>
                } />
                <Route path="/jobs/:jobId/edit" element={
                  <RoleProtectedRoute allowedRoles={['Main-Contractor']}>
                    <JobEditPage />
                  </RoleProtectedRoute>
                } />
                {/* Client Updates — Client role only */}
                <Route path="/client-updates" element={
                  <RoleProtectedRoute allowedRoles={['Client']}>
                    <ClientUpdatesPage />
                  </RoleProtectedRoute>
                } />

                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/profile" element={<ProfilePage />} />
              </Route>

              {/* Error Routes */}
              <Route path="/unauthorized" element={<UnauthorizedPage />} />

              {/* Root: smart redirect based on auth state (handled by PublicRoute) */}
              <Route path="/" element={<PublicRoute><Navigate to="/login" replace /></PublicRoute>} />

              {/* Catch-all */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
