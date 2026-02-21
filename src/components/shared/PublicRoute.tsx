import { useAuth } from '@/contexts/AuthContext';
import { Navigate } from 'react-router-dom';
import { ReactNode } from 'react';

interface PublicRouteProps {
    children: ReactNode;
}

/**
 * PublicRoute — wraps auth pages (login, forgot-password, verify-email).
 * If the user is already authenticated, redirects them to /dashboard.
 * While auth state is loading, renders nothing (avoids flicker to login then dashboard).
 */
export function PublicRoute({ children }: PublicRouteProps) {
    const { user, authReady } = useAuth();

    // Wait for auth to resolve before deciding
    if (!authReady) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-background">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent mx-auto mb-4" />
                    <p className="text-muted-foreground text-sm">Loading...</p>
                </div>
            </div>
        );
    }

    // Already logged in — send to dashboard
    if (user) {
        return <Navigate to="/dashboard" replace />;
    }

    // Not logged in — render the auth page normally
    return <>{children}</>;
}
