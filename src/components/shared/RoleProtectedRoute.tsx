import { useAuth, UserProfile } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";
import { ReactNode } from "react";
import { getRoleHomeRoute } from "@/lib/roleRedirect";

interface RoleProtectedRouteProps {
  children: ReactNode;
  /** Roles that are allowed to see this route */
  allowedRoles: Array<UserProfile["role"]>;
}

/**
 * RoleProtectedRoute — renders children only if the authenticated user
 * has one of the allowed roles. Otherwise redirects to the user's own
 * role home page so they always land somewhere useful, never a dead end.
 */
export const RoleProtectedRoute = ({
  children,
  allowedRoles,
}: RoleProtectedRouteProps) => {
  const { user, authReady } = useAuth();

  // Loading state
  if (!authReady) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent mx-auto mb-4" />
          <p className="text-muted-foreground text-sm">Verifying permissions...</p>
        </div>
      </div>
    );
  }

  // Not authenticated at all
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Authenticated but wrong role — redirect to their home, not /unauthorized
  if (!allowedRoles.includes(user.role)) {
    const home = getRoleHomeRoute(user.role);
    return <Navigate to={home} replace />;
  }

  return <>{children}</>;
};