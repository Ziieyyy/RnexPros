import { useAuth } from '@/contexts/AuthContext';
import { Navigate } from 'react-router-dom';
import { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { AlertCircle, UserX, WifiOff, Clock } from 'lucide-react';

interface ProtectedRouteProps {
  children: ReactNode;
}

/**
 * ProtectedRoute — blocks unauthenticated access to all app routes.
 * Shows context-aware error UI when a session exists but profile failed to load.
 */
export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, authReady, session, profileErrorReason, retryProfileFetch, logout } = useAuth();

  // While auth state is being resolved
  if (!authReady) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent mx-auto mb-4" />
          <p className="text-muted-foreground text-sm">Initializing session...</p>
        </div>
      </div>
    );
  }

  // No session and no user — go to login
  if (!session && !user) {
    return <Navigate to="/login" replace />;
  }

  // Session exists but profile failed — show a context-aware error
  if (session && !user) {
    const errorConfig = {
      no_account: {
        icon: <UserX size={22} className="flex-shrink-0 mt-0.5" />,
        title: 'Account Not Provisioned',
        message:
          'Your login credentials are valid, but your account does not exist in this system. Please contact your administrator to be granted access.',
        showRetry: false,
      },
      fetch_error: {
        icon: <WifiOff size={22} className="flex-shrink-0 mt-0.5" />,
        title: 'Profile Load Failed',
        message: 'Your session is valid but your profile could not be loaded. This may be a temporary network issue.',
        showRetry: true,
      },
      timeout: {
        icon: <Clock size={22} className="flex-shrink-0 mt-0.5" />,
        title: 'Request Timed Out',
        message: 'Loading your profile took too long. Please check your connection and try again.',
        showRetry: true,
      },
      // Fallback
      null: {
        icon: <AlertCircle size={22} className="flex-shrink-0 mt-0.5" />,
        title: 'Profile Load Failed',
        message: 'Failed to load your profile. Please try again.',
        showRetry: true,
      },
    };

    const cfg = errorConfig[profileErrorReason ?? 'null'] ?? errorConfig['null'];

    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="max-w-sm w-full mx-4 space-y-3">
          <div className="border border-destructive/30 bg-destructive/10 text-destructive rounded-xl p-6">
            <div className="flex items-start gap-3">
              {cfg.icon}
              <div className="flex-1">
                <h2 className="font-semibold text-base mb-1">{cfg.title}</h2>
                <p className="text-sm mb-4 opacity-80">{cfg.message}</p>
                <div className="flex flex-col gap-2">
                  {cfg.showRetry && (
                    <Button variant="outline" onClick={retryProfileFetch} className="w-full">
                      Try Again
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    onClick={logout}
                    className="w-full text-destructive hover:text-destructive"
                  >
                    Sign out
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // No user at all (session was cleared by no_account handler) — go to login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}