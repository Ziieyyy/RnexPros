import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { LoadingStates } from "@/components/shared/LoadingStates";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Search, MapPin, ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

interface Job {
  id: string;
  title: string;
  client: string | null;
  location: string | null;
  status: string;
  progress: number;
}

interface JobSelectionInterfaceProps {
  title?: string;
  description?: string;
}

/**
 * JobSelectionInterface component displays a list of active jobs
 * with search functionality for users to select a job context.
 * 
 * Requirements: 2.2
 * 
 * Features:
 * - Display list of active jobs with search functionality
 * - Handle job selection and set job_id parameter
 * - Show empty state when no jobs exist
 */
export function JobSelectionInterface({
  title = "Select a Job",
  description = "Please select a job to continue",
}: JobSelectionInterfaceProps) {
  const [, setSearchParams] = useSearchParams();
  const { user, authReady } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!authReady || !user) {
      setLoading(false);
      return;
    }

    const fetchJobs = async () => {
      setLoading(true);
      setError(null);
      try {
        const { data, error: jobsError } = await supabase
          .from("jobs")
          .select("id, title, client, location, status, progress")
          .order("created_at", { ascending: false });

        if (jobsError) throw jobsError;
        setJobs((data || []) as Job[]);
      } catch (err: any) {
        console.error("Error fetching jobs:", err);
        setError("Unable to load jobs. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchJobs();
  }, [authReady, user]);

  const filteredJobs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return jobs;
    return jobs.filter(
      (job) =>
        job.title?.toLowerCase().includes(query) ||
        job.client?.toLowerCase().includes(query) ||
        job.location?.toLowerCase().includes(query)
    );
  }, [jobs, searchQuery]);

  const handleJobSelect = (jobId: string) => {
    setSearchParams({ job: jobId });
  };

  const getJobStatusBadge = (status: string) => {
    const s = (status || "").toLowerCase();
    if (s === "completed")
      return { className: "bg-green-100 text-green-700 border-green-200", label: "Completed" };
    if (s === "in-progress" || s === "in progress")
      return { className: "bg-blue-100 text-blue-700 border-blue-200", label: "In Progress" };
    if (s === "pending")
      return { className: "bg-yellow-100 text-yellow-800 border-yellow-200", label: "Pending" };
    if (s === "on-hold" || s === "on hold")
      return { className: "bg-orange-100 text-orange-700 border-orange-200", label: "On Hold" };
    return { className: "bg-gray-100 text-gray-700 border-gray-200", label: status || "Pending" };
  };

  if (loading) {
    return <LoadingStates.CardsGrid />;
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl mx-auto">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-foreground">{title}</h1>
        <p className="text-muted-foreground">{description}</p>
      </div>

      {error && (
        <div className="border border-destructive/30 bg-destructive/10 text-destructive rounded-lg p-4">
          <p className="font-medium">{error}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => window.location.reload()}
          >
            Retry
          </Button>
        </div>
      )}

      <div className="flex w-full md:max-w-sm items-center space-x-2">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search jobs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-background pl-9"
          />
        </div>
      </div>

      {filteredJobs.length === 0 ? (
        <div className="text-center py-12 bg-muted/30 rounded-lg border border-dashed">
          <p className="text-muted-foreground">
            {searchQuery
              ? "No jobs found matching your search."
              : "No jobs available. Please contact your administrator."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredJobs.map((job) => {
            const statusUi = getJobStatusBadge(job.status);
            const progress = Math.min(100, Math.max(0, Number(job.progress || 0)));

            return (
              <Card
                key={job.id}
                className="group hover:border-primary/50 transition-all cursor-pointer hover:shadow-md"
                onClick={() => handleJobSelect(job.id)}
              >
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start gap-4">
                    <div className="min-w-0 flex-1">
                      <CardTitle className="text-lg group-hover:text-primary transition-colors truncate">
                        {job.title}
                      </CardTitle>
                      <CardDescription className="flex items-center gap-1 mt-1 truncate">
                        <MapPin size={12} /> {job.location || "—"}
                      </CardDescription>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "px-2.5 py-0.5 rounded-full font-medium border flex-shrink-0",
                        statusUi.className
                      )}
                    >
                      {statusUi.label}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center text-sm text-muted-foreground">
                    <span className="truncate">
                      Client: <span className="text-foreground font-medium">{job.client || "—"}</span>
                    </span>
                    <span className="flex-shrink-0 ml-2">{progress}%</span>
                  </div>

                  <Progress value={progress} className="h-2" />

                  <div className="flex justify-end">
                    <span className="text-xs font-semibold text-primary flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                      Select Job <ArrowRight size={12} />
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
