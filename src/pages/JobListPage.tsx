import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Filter,
  MapPin,
  Calendar,
  Users,
  ChevronRight,
  Building,
  Plus,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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

interface Job {
  id: number;
  title: string;
  client: string;
  location: string;
  start_date: string;
  end_date: string;
  status: string;
  progress: number;
}

export default function JobListPage() {
  const navigate = useNavigate();
  const { user, authReady } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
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
        const { data, error } = await supabase
          .from('jobs')
          .select('*');

        if (error) throw error;
        setJobs(data || []);
      } catch (err: any) {
        console.error('Error fetching jobs:', err);
        setError('Failed to load jobs. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    
    fetchJobs();
  }, [authReady, user]);
  
  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      const matchesSearch =
        job.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        job.client.toLowerCase().includes(searchQuery.toLowerCase()) ||
        job.location.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus =
        statusFilter === "all" || job.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [jobs, searchQuery, statusFilter]);

  if (loading) {
    return <LoadingStates.CardsGrid />;
  }

  if (error) {
    return <EmptyState type="error" message={error} />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Jobs</h1>
          <p className="text-muted-foreground">
            View and manage all your construction projects.
          </p>
        </div>
        {user?.role === 'Main-Contractor' && (
          <Button onClick={() => navigate('/jobs/create')}>
            <Plus size={16} className="mr-2" /> Create Job
          </Button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <Input
            placeholder="Search by name, client, or location..."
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
            <SelectItem value="in-progress">In Progress</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filteredJobs.length === 0 ? (
        <EmptyState
          type="jobs"
          title="No Jobs Found"
          message={searchQuery || statusFilter !== 'all' ? "Try adjusting your search or filters." : "No jobs have been created yet."}
          onAction={() => navigate('/jobs/create')}
          actionLabel="Create First Job"
          showAction={user?.role === 'Main-Contractor'}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredJobs.map((job) => (
            <Card
              key={job.id}
              variant="interactive"
              className="cursor-pointer"
              onClick={() => navigate(`/jobs/${job.id}`)}
            >
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Building size={16} className="text-accent flex-shrink-0" />
                      <h3 className="font-semibold text-foreground truncate">{job.title}</h3>
                    </div>
                    <p className="text-sm text-muted-foreground truncate">{job.client}</p>
                  </div>
                  <Badge variant={job.status === 'completed' ? 'success' : 'default'}>{job.status}</Badge>
                </div>

                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                  <MapPin size={14} className="flex-shrink-0" />
                  <span className="truncate">{job.location}</span>
                </div>

                <div className="mb-4">
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="text-muted-foreground">Progress</span>
                    <span className="font-medium">{job.progress}%</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-accent rounded-full" style={{ width: `${job.progress}%` }} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Calendar size={14} />
                    <span>{new Date(job.start_date).toLocaleDateString()}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-4 pt-4 border-t">
                  <span className="text-sm text-muted-foreground">&nbsp;</span>
                  <Button variant="ghost" size="sm">View Job <ChevronRight size={14} /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
