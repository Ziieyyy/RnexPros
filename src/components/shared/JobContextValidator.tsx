import { useEffect, useState, ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { LoadingStates } from "@/components/shared/LoadingStates";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface JobContextValidatorProps {
  children: ReactNode;
  redirectTo?: string;
  renderJobSelection: () => ReactNode;
}

/**
 * JobContextValidator component validates job_id from URL parameters
 * and ensures the job exists and the user has access to it.
 * 
 * Requirements: 2.2, 2.4, 2.5
 * 
 * Behavior:
 * - If job_id is missing: Shows job selection interface
 * - If job_id is present but invalid: Shows error banner
 * - If job_id is valid: Renders children
 * - Shows loading state during validation
 */
export function JobContextValidator({
  children,
  renderJobSelection,
}: JobContextValidatorProps) {
  const [searchParams] = useSearchParams();
  const { user, authReady } = useAuth();
  const jobId = searchParams.get("job");

  const [validating, setValidating] = useState(false);
  const [valid, setValid] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Reset state when jobId changes
    setValid(false);
    setError(null);

    // If no job_id, don't validate (will show job selection)
    if (!jobId) {
      setValidating(false);
      return;
    }

    // Wait for auth to be ready
    if (!authReady || !user) {
      return;
    }

    // Validate job exists and user has access
    const validateJobAccess = async () => {
      setValidating(true);
      setError(null);

      // Add timeout wrapper
      const timeoutPromise = new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error('Job validation timeout')), 8000)
      );

      try {
        const jobPromise = supabase
          .from("jobs")
          .select("id, title")
          .eq("id", jobId)
          .single();

        const { data, error: jobError } = await Promise.race([jobPromise, timeoutPromise]);

        if (jobError) {
          // Check if it's a "not found" error
          const msg = String((jobError as any)?.message || "");
          const code = String((jobError as any)?.code || "");
          const notFound = code === "PGRST116" || msg.toLowerCase().includes("0 rows");

          if (notFound) {
            setError("Job not found. Please select a valid job.");
          } else {
            // Could be an RLS/permission error
            setError("Unable to access this job. You may not have permission to view it.");
          }
          setValid(false);
        } else if (data) {
          // Job exists and user has access
          setValid(true);
          setError(null);
        } else {
          setError("Job not found. Please select a valid job.");
          setValid(false);
        }
      } catch (err: any) {
        console.error("Error validating job access:", err);
        setError(err.message === 'Job validation timeout'
          ? "Job validation is taking too long. Please check your connection and try again."
          : "An error occurred while validating job access. Please try again.");
        setValid(false);
      } finally {
        setValidating(false);
      }
    };

    validateJobAccess();
  }, [jobId, authReady, user]);

  // Show job selection interface when job_id is missing
  if (!jobId) {
    return <>{renderJobSelection()}</>;
  }

  // Show loading state during validation
  if (validating) {
    return (
      <div className="space-y-6 animate-fade-in max-w-7xl mx-auto">
        <div className="space-y-2">
          <LoadingStates.Card />
        </div>
        <LoadingStates.Table />
      </div>
    );
  }

  // Show error banner when job_id is invalid
  if (error || !valid) {
    return (
      <div className="space-y-6 animate-fade-in max-w-7xl mx-auto">
        <div className="border border-destructive/30 bg-destructive/10 text-destructive rounded-lg p-6">
          <div className="flex items-start gap-3">
            <AlertCircle size={24} className="flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <h2 className="font-semibold text-lg mb-2">Invalid Job Context</h2>
              <p className="text-sm mb-4">
                {error || "The selected job is invalid or you don't have access to it."}
              </p>
              <Button
                variant="outline"
                onClick={() => {
                  // Clear job parameter to return to selection
                  window.location.href = window.location.pathname;
                }}
              >
                Select a Different Job
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Render children when job_id is valid
  return <>{children}</>;
}
