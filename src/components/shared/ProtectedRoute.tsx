import { useAuth } from '@/contexts/AuthContext';
import { Navigate } from 'react-router-dom';
import { ReactNode } from 'react';

interface ProtectedRouteProps {
  children: ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, authReady } = useAuth();

  // While waiting for the initial auth state to be determined.
  if (!authReady) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent mx-auto mb-4"></div>
          <p className="text-muted-foreground">Initializing Session...</p>
        </div>
      </div>
    );
  }

  // If auth is ready and there is no user, redirect to login.
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // If auth is ready and a user exists, render the protected content.
  return <>{children}</>;
}