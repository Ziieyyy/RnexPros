import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Filter,
  MapPin,
  Calendar,
  ChevronRight,
  Building,
  Plus,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/shared/EmptyState";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { LoadingStates } from "@/components/shared/LoadingStates";
import { Progress } from "@/components/ui/progress";

// Custom hook for debouncing
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

interface Job {
  id: string;
  title: string;
  client: string | null;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  progress: number;
}

export default function JobListPage() {
  const navigate = useNavigate();
  const { user, authReady } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 300); // 300ms debounce - Requirements 5.5
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);

  useEffect(() => {
    if (!authReady) return; // Wait for authentication to be ready
    if (!user) {
      setLoading(false);
      return; // No user, so don't fetch
    }

    const fetchJobs = async () => {
      setLoading(true);
      setError(null);
      try {
        // RLS enforces job_members-based access at the database level.
        // Main-Contractor sees all jobs; other roles see only assigned jobs.
        // No client-side filtering needed.
        const { data, error } = await supabase
          .from('jobs')
          .select('id, title, client, location, start_date, end_date, status, progress')
          .order('created_at', { ascending: false });

        if (error) throw error;

        setJobs((data || []) as Job[]);
      } catch (err: any) {
        console.error('Error fetching jobs:', err);
        setError('Unable to load projects. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchJobs();
  }, [authReady, user]);

  const filteredJobs = useMemo(() => {
    const q = debouncedSearchQuery.trim().toLowerCase(); // Use debounced value - Requirements 5.5
    return jobs.filter((job) => {
      // Filter by title or client (case-insensitive) - Requirements 5.5
      const matchesSearch =
        (job.title || '').toLowerCase().includes(q) ||
        (job.client || '').toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "all" || job.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [jobs, debouncedSearchQuery, statusFilter]);

  const formatDate = (value: string | null) => {
    if (!value) return "—";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString();
  };

  const getStatusBadgeVariantAndLabel = (status: string) => {
    const s = (status || '').toLowerCase();
    if (s === 'completed') return { className: 'bg-green-100 text-green-700 border-green-200', label: 'Completed' };
    if (s === 'active') return { className: 'bg-blue-100 text-blue-700 border-blue-200', label: 'Active' };
    if (s === 'pending') return { className: 'bg-yellow-100 text-yellow-800 border-yellow-200', label: 'Pending' };
    if (s === 'on-hold') return { className: 'bg-gray-100 text-gray-700 border-gray-200', label: 'On Hold' };
    // Legacy status support
    if (s === 'in-progress' || s === 'in progress') return { className: 'bg-blue-100 text-blue-700 border-blue-200', label: 'Active' };
    if (s === 'new-project' || s === 'new project') return { className: 'bg-yellow-100 text-yellow-800 border-yellow-200', label: 'Pending' };
    return { className: 'bg-gray-100 text-gray-700 border-gray-200', label: status || 'Pending' };
  };

  if (loading) {
    return <LoadingStates.CardsGrid />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {error && (
        <div className="border border-destructive/30 bg-destructive/10 text-destructive rounded-lg p-4">
          <p className="font-medium">{error}</p>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Projects</h1>
          <p className="text-muted-foreground">View and manage all your construction projects</p>
        </div>
        {(user?.role === 'Main-Contractor' || user?.role === 'Project Coordinator') && (
          <Button variant="accent" onClick={() => navigate('/jobs/create')}>
            <Plus size={16} className="mr-2" /> Create Job
          </Button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <Input
            placeholder="Search by project name or client"
            icon={<Search size={16} />}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-48">
            <Filter size={16} className="mr-2" />
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="on-hold">On Hold</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filteredJobs.length === 0 ? (
        <EmptyState
          type="jobs"
          title="No projects found. Create your first job to get started."
          description={searchQuery.trim() || statusFilter !== 'all'
            ? "Try adjusting your search or filters."
            : "No projects have been created yet."}
          actionLabel={(user?.role === 'Main-Contractor' || user?.role === 'Project Coordinator') ? "Create Job" : undefined}
          onAction={(user?.role === 'Main-Contractor' || user?.role === 'Project Coordinator') ? () => navigate('/jobs/create') : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredJobs.map((job) => {
            const statusUi = getStatusBadgeVariantAndLabel(job.status);
            const progress = Math.min(100, Math.max(0, Number(job.progress || 0)));
            return (
              <Card
                key={job.id}
                variant="interactive"
                className="cursor-pointer"
                onClick={() => {
                  if (!job.id) return;
                  navigate(`/jobs/${job.id}`);
                }}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Building size={16} className="text-accent flex-shrink-0" />
                        <h3 className="font-semibold text-foreground truncate">{job.title}</h3>
                      </div>
                      <p className="text-sm text-muted-foreground truncate">{job.client || "—"}</p>
                    </div>
                    <Badge variant="outline" className={cn("px-2.5 py-0.5 rounded-full font-medium border", statusUi.className)}>
                      {statusUi.label}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                    <MapPin size={14} className="flex-shrink-0" />
                    <span className="truncate">{job.location || "—"}</span>
                  </div>

                  <div className="mb-4">
                    <div className="flex items-center justify-between text-sm mb-1.5">
                      <span className="text-muted-foreground">Progress</span>
                      <span className="font-medium">{progress}%</span>
                    </div>
                    <Progress value={progress} className="h-2" />
                  </div>

                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar size={14} />
                    <span>Due: {formatDate(job.end_date)}</span>
                  </div>

                  <div className="flex items-center justify-between mt-4 pt-4 border-t">
                    <span className="text-sm text-muted-foreground">&nbsp;</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!job.id) return;
                        navigate(`/jobs/${job.id}`);
                      }}
                    >
                      View Job <ChevronRight size={14} />
                    </Button>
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
