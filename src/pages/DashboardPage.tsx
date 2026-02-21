import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  Briefcase,
  ClipboardList,
  Users,
  TrendingUp,
  Calendar,
  ChevronRight,
  Plus,
  Clock,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from '@/lib/supabase';
import { jobMembershipUtils } from '@/lib/supabase-job-membership';
import { LoadingStates } from "@/components/shared/LoadingStates";
import { Progress } from "@/components/ui/progress";

// Define interfaces for our data structures
interface DashboardStats {
  activeJobsCount: number;
  pendingDailyLogsCount: number;
  totalUsersCount: number;
  averageJobProgress: number;
}

interface RecentProjectItem {
  id: string;
  title: string;
  client: string;
  status: string;
  progress: number;
}

interface RecentDailyLogItem {
  id: string;
  jobName: string;
  logDate: string;
  createdBy: string;
  status: 'draft' | 'pending' | 'approved' | 'rejected';
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user, authReady } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [stats, setStats] = useState<DashboardStats>({
    activeJobsCount: 0,
    pendingDailyLogsCount: 0,
    totalUsersCount: 0,
    averageJobProgress: 0,
  });
  const [recentProjects, setRecentProjects] = useState<RecentProjectItem[]>([]);
  const [recentDailyLogs, setRecentDailyLogs] = useState<RecentDailyLogItem[]>([]);

  const isMainContractor = user?.role === 'Main-Contractor';

  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const toLogStatusLabel = (status: RecentDailyLogItem['status']) => {
    switch (status) {
      case 'draft':
        return 'Draft';
      case 'pending':
        return 'Submitted';
      case 'approved':
        return 'Approved';
      case 'rejected':
        return 'Rejected';
      default:
        return 'Submitted';
    }
  };

  const displayValue = (value: string) => {
    return value && value.trim().length > 0 ? value : '—';
  };

  const applyDashboardData = async (data: any) => {
    setStats({
      activeJobsCount: Number(data.active_jobs_count || 0),
      pendingDailyLogsCount: Number(data.pending_logs_count || 0),
      totalUsersCount: Number(data.total_users_count || 0),
      averageJobProgress: Number(data.average_job_progress || 0),
    });

    setRecentProjects(
      (data.recent_projects || []).map((p: any) => ({
        id: String(p.id),
        title: String(p.title || ''),
        client: String(p.client || ''),
        status: String(p.status || ''),
        progress: Number(p.progress || 0),
      }))
    );

    setRecentDailyLogs(
      (data.recent_logs || []).map((l: any) => ({
        id: String(l.id),
        jobName: String(l.job_title || ''),
        logDate: l.date ? new Date(l.date).toLocaleDateString() : '',
        createdBy: String(l.user_name || ''),
        status: l.status as RecentDailyLogItem['status'],
      }))
    );
  };

  const toLogStatusVariant = (status: RecentDailyLogItem['status']) => {
    switch (status) {
      case 'approved':
        return 'approved' as const;
      case 'rejected':
        return 'rejected' as const;
      case 'draft':
        return 'outline' as const;
      default:
        return 'pending' as const;
    }
  };

  useEffect(() => {
    // Only fetch data once auth is ready and we have a user
    if (!authReady || !user) {
      if (authReady) setLoading(false); // If auth is ready but no user, stop loading
      return;
    }

    const fetchDashboardData = async () => {
      setLoading(true);
      setError(null);
      
      // Add timeout wrapper
      const timeoutPromise = new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error('Dashboard data fetch timeout')), 15000)
      );

      try {
        let data: any;
        try {
          const rpcPromise = supabase.rpc('get_dashboard_data');
          const { data: rpcData, error: rpcError } = await Promise.race([rpcPromise, timeoutPromise]);
          if (rpcError) throw rpcError;
          data = rpcData;
        } catch (rpcError: any) {
          console.warn('RPC get_dashboard_data failed, falling back to manual fetch:', rpcError);

          // Manual fallback fetch - PARALLELIZED with job membership filtering
          const [
            accessibleJobs,
            { count: pendingDailyLogsCount }, 
            { count: totalUsersCount }
          ] = await Promise.race([
            Promise.all([
              jobMembershipUtils.fetchAccessibleJobs(user.id, user.role),
              supabase
                .from('daily_logs')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'pending'),
              supabase
                .from('users')
                .select('*', { count: 'exact', head: true })
            ]),
            timeoutPromise
          ]);

          // Filter active jobs and calculate stats
          const activeJobs = accessibleJobs.filter(
            (job: any) => job.status !== 'completed' && job.status !== 'cancelled'
          );
          const inProgressJobs = accessibleJobs.filter((job: any) => job.status === 'in-progress');
          
          const avgProgress = inProgressJobs.length > 0
            ? inProgressJobs.reduce((acc: number, j: any) => acc + (j.progress || 0), 0) / inProgressJobs.length
            : 0;

          // Get recent projects (top 5 most recent)
          const recentProjectsRows = accessibleJobs.slice(0, 5);

          // Get recent logs for accessible jobs
          const accessibleJobIds = accessibleJobs.map((job: any) => job.id);
          const { data: recentLogsRows, error: recentLogsError } = await supabase
            .from('daily_logs')
            .select('id, date, status, job:jobs(title), user:users(name)')
            .in('job_id', accessibleJobIds.length > 0 ? accessibleJobIds : ['00000000-0000-0000-0000-000000000000']) // Prevent empty array error
            .order('date', { ascending: false })
            .limit(5);

          if (recentLogsError) throw recentLogsError;

          data = {
            active_jobs_count: activeJobs.length,
            pending_logs_count: pendingDailyLogsCount || 0,
            total_users_count: totalUsersCount || 0,
            average_job_progress: avgProgress,
            recent_projects: recentProjectsRows.map((p: any) => ({
              id: p.id,
              title: p.title,
              client: p.client,
              status: p.status,
              progress: p.progress,
            })),
            recent_logs: (recentLogsRows || []).map((l: any) => ({
              id: l.id,
              date: l.date,
              status: l.status,
              job_title: l.job?.title || '',
              user_name: l.user?.name || '',
            })),
          };
        }

        await applyDashboardData(data);

      } catch (err: any) {
        console.error('Error fetching dashboard data:', err);
        setError(err.message === 'Dashboard data fetch timeout' 
          ? 'Dashboard is taking too long to load. Please check your connection and try again.'
          : 'Failed to load dashboard data. Please try again later.');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [authReady, user]); // Depend on authReady and user

  if (loading) {
    return <LoadingStates.Dashboard />;
  }

  if (error) {
    return (
      <div className="text-center py-10">
        <div className="mx-auto h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center text-destructive">!</div>
        <h2 className="mt-4 text-lg font-medium">Failed to load dashboard</h2>
        <p className="mt-2 text-sm text-muted-foreground">{error}</p>
      </div>
    );
  }

  const avgProgressRounded = Math.round(stats.averageJobProgress || 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 1) Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Welcome back, {user?.name || 'User'}
            <br />
            Here's what's happening with your projects today.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-sm text-muted-foreground">{todayLabel}</div>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              if (!authReady || !user) return;
              setLoading(true);
              setError(null);
              try {
                const { data: rpcData, error: rpcError } = await supabase.rpc('get_dashboard_data');
                if (rpcError) throw rpcError;

                await applyDashboardData(rpcData);
              } catch (err: any) {
                setError(err?.message || 'Failed to refresh dashboard.');
              } finally {
                setLoading(false);
              }
            }}
          >
            <RefreshCw size={16} className="mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* 2) KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card variant="interactive" onClick={() => navigate('/jobs')}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium text-muted-foreground">Active Jobs</span>
              <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
                <Briefcase size={20} className="text-accent" />
              </div>
            </div>
            <div className="text-3xl font-bold text-foreground mb-1">{stats.activeJobsCount}</div>
          </CardContent>
        </Card>

        <Card variant="interactive" onClick={() => navigate('/daily-logs')}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium text-muted-foreground">Pending Daily Logs</span>
              <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
                <ClipboardList size={20} className={stats.pendingDailyLogsCount > 0 ? 'text-destructive' : 'text-accent'} />
              </div>
            </div>
            <div className="text-3xl font-bold text-foreground mb-1">{stats.pendingDailyLogsCount}</div>
            {stats.pendingDailyLogsCount > 0 && (
              <p className="text-xs text-destructive mt-1">Requires attention</p>
            )}
          </CardContent>
        </Card>

        <Card variant="interactive" onClick={() => navigate('/users')}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium text-muted-foreground">Total Users</span>
              <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
                <Users size={20} className="text-accent" />
              </div>
            </div>
            <div className="text-3xl font-bold text-foreground mb-1">{stats.totalUsersCount}</div>
          </CardContent>
        </Card>

        <Card variant="interactive" onClick={() => navigate('/jobs')}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium text-muted-foreground">Average Job Progress</span>
              <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
                <TrendingUp size={20} className="text-accent" />
              </div>
            </div>
            <div className="text-3xl font-bold text-foreground mb-3">{avgProgressRounded}%</div>
            <Progress value={avgProgressRounded} className="h-2" />
          </CardContent>
        </Card>
      </div>

      {/* 3 + 4) Mid Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 3) Recent Projects */}
        <Card variant="elevated">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Briefcase size={20} className="text-accent" />
              Recent Projects
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/jobs')}>
              View all <ChevronRight size={16} />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentProjects.length === 0 ? (
              <p className="text-sm text-muted-foreground">No projects have been created yet.</p>
            ) : (
              recentProjects.slice(0, 5).map((project) => (
                <div
                  key={project.id}
                  className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/30 transition-colors cursor-pointer"
                  onClick={() => navigate(`/jobs/${project.id}`)}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm truncate">{displayValue(project.title)}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {displayValue(project.client)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <div className="text-right">
                      <Badge variant={
                        project.status === 'completed' ? 'approved' : 
                        project.status === 'in-progress' ? 'in-progress' : 
                        'pending'
                      } className="capitalize">
                        {project.status}
                      </Badge>
                      <p className="text-xs text-muted-foreground mt-1">{project.progress}% complete</p>
                    </div>
                    <ChevronRight size={16} className="text-muted-foreground" />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* 4) Recent Daily Logs */}
        <Card variant="elevated">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Clock size={20} className="text-accent" />
              Recent Daily Logs
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/daily-logs')}>
              View all <ChevronRight size={16} />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentDailyLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No daily logs have been submitted yet.</p>
            ) : (
              recentDailyLogs.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/30 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{displayValue(log.jobName)}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {displayValue(log.logDate)} • {displayValue(log.createdBy)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Badge variant={toLogStatusVariant(log.status)}>{toLogStatusLabel(log.status)}</Badge>
                    <Button variant="ghost" size="sm" onClick={() => navigate(`/daily-logs/${log.id}`)}>
                      View <ChevronRight size={14} />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* 5) Quick Actions */}
      {isMainContractor && (
        <Card variant="elevated">
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row gap-3">
            <Button variant="accent" onClick={() => navigate('/jobs/create')} className="justify-start">
              <Plus size={16} className="mr-2" />
              Create Job
            </Button>
            <Button variant="accent" onClick={() => navigate('/daily-logs')} className="justify-start">
              <ClipboardList size={16} className="mr-2" />
              New Daily Log
            </Button>
            <Button variant="accent" onClick={() => navigate('/schedules')} className="justify-start">
              <Calendar size={16} className="mr-2" />
              View Schedules
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
