import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/shared/ProtectedRoute";
import { RoleProtectedRoute } from "@/components/shared/RoleProtectedRoute";

// Auth Pages
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import VerifyEmailPage from "./pages/auth/VerifyEmailPage";

// App Pages
import DashboardPage from "./pages/DashboardPage";
import JobListPage from "./pages/JobListPage";
import JobDetailPage from "./pages/JobDetailPage";
import DailyLogHistoryPage from "./pages/DailyLogHistoryPage";
import DailyLogDetailPage from "./pages/DailyLogDetailPage";
import AddDailyLogPage from "./pages/AddDailyLogPage";
import NotificationsPage from "./pages/NotificationsPage";
import ProfilePage from "./pages/ProfilePage";
import VariationOrderPage from "./pages/VariationOrderPage";
import GanttChartPage from "./pages/GanttChartPage";
import JobCreationPage from "./pages/JobCreationPage";
import JobSelectionPage from "./pages/JobSelectionPage";
import UserManagementPage from "./pages/UserManagementPage";
import SchedulePage from "./pages/SchedulePage";
import ProjectGanttPage from "./pages/ProjectGanttPage";
// Error Pages
import NotFoundPage from "./pages/NotFoundPage";
import UnauthorizedPage from "./pages/UnauthorizedPage";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            {/* Auth Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />

            {/* App Routes with Layout - Protected */}
            <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/jobs" element={<JobListPage />} />
              <Route path="/jobs/:jobId" element={<JobDetailPage />} />
              <Route path="/jobs/:jobId/logs" element={<DailyLogHistoryPage />} />
              <Route path="/jobs/:jobId/logs/add" element={<AddDailyLogPage />} />

              {/* Job Selection Routes */}
              <Route path="/daily-logs" element={<JobSelectionPage title="Daily Logs" description="Select a job to view its daily logs." basePath="/jobs/:id/logs" />} />
              <Route path="/schedules" element={<SchedulePage />} />
              <Route path="/gantt" element={<GanttChartPage />} />
              <Route path="/gantt/project/:projectId" element={<ProjectGanttPage />} />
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

              {/* User Management */}
              <Route path="/users" element={
                <RoleProtectedRoute allowedRoles={['Main-Contractor']}>
                  <UserManagementPage />
                </RoleProtectedRoute>
              } />

              <Route path="/jobs/create" element={
                <RoleProtectedRoute allowedRoles={['Main-Contractor']}>
                  <JobCreationPage />
                </RoleProtectedRoute>
              } />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>

            {/* Error Routes */}
            <Route path="/unauthorized" element={<UnauthorizedPage />} />

            {/* Redirects */}
            <Route path="/" element={<Navigate to="/login" replace />} />

            {/* Catch-all */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
