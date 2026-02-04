import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Mail, CheckCircle, AlertCircle, RotateCcw } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const { user, authReady } = useAuth();
  const [status, setStatus] = useState<'pending' | 'success' | 'error'>('pending');
  const [message, setMessage] = useState('Please wait while we verify your email address...');
  const [resendEmail, setResendEmail] = useState('');
  const [resendError, setResendError] = useState('');
  const [resendSuccess, setResendSuccess] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);

  useEffect(() => {
    if (!authReady) {
      // If auth state is not ready, we are waiting for onAuthStateChange to fire.
      setStatus('pending');
      setMessage('Verifying your session...');
      return;
    }

    if (user) {
      // User is logged in, which means verification was successful.
      setStatus('success');
      setMessage('Email verified successfully! Redirecting you to the dashboard.');
      setTimeout(() => navigate('/dashboard', { replace: true }), 2000);
    } else {
      // Auth is ready, but there's no user. Verification likely failed or hasn't happened.
      setStatus('error');
      setMessage('Verification failed or link has expired. You can request a new verification link below.');
    }
  }, [user, authReady, navigate]);

  const handleResendVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail) {
      setResendError("Please enter your email address.");
      return;
    }

    setResendLoading(true);
    setResendError('');
    setResendSuccess(false);

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: resendEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/dashboard`,
        },
      });

      if (error) {
        setResendError(error.message || 'Failed to resend verification email.');
      } else {
        setResendSuccess(true);
      }
    } catch (error) {
      setResendError('An unexpected error occurred.');
    } finally {
      setResendLoading(false);
    }
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'success':
        return <CheckCircle size={48} className="text-success mx-auto mb-4" />;
      case 'error':
        return <AlertCircle size={48} className="text-destructive mx-auto mb-4" />;
      default:
        return <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent mx-auto mb-4"></div>;
    }
  };

  const getStatusTitle = () => {
    switch (status) {
      case 'success':
        return 'Email Verified!';
      case 'error':
        return 'Verification Required';
      default:
        return 'Verifying...';
    }
  };

  return (
    <AuthLayout title={getStatusTitle()} subtitle="">
      <div className="text-center py-8">
        {getStatusIcon()}
        
        <p className="text-lg mb-6">{message}</p>

        {status === 'success' && (
          <Button 
            variant="accent" 
            size="lg" 
            className="w-full"
            onClick={() => navigate('/dashboard', { replace: true })}
          >
            Go to Dashboard
          </Button>
        )}

        {status === 'error' && (
          <form onSubmit={handleResendVerification} className="space-y-4">
            <p className="text-muted-foreground">
              Enter your email to receive a new verification link.
            </p>
            <Input
              type="email"
              placeholder="your.email@example.com"
              value={resendEmail}
              onChange={(e) => setResendEmail(e.target.value)}
              disabled={resendLoading}
            />
            <Button 
              type="submit"
              variant="outline" 
              size="lg" 
              className="w-full"
              loading={resendLoading}
            >
              <RotateCcw size={16} className="mr-2" />
              Resend Verification Email
            </Button>
            {resendError && <p className="text-destructive text-sm">{resendError}</p>}
            {resendSuccess && <p className="text-success text-sm">A new verification link has been sent to your email.</p>}
            <Button 
              variant="ghost" 
              className="w-full"
              onClick={() => navigate('/login')}
            >
              Back to Login
            </Button>
          </form>
        )}
      </div>
    </AuthLayout>
  );
}