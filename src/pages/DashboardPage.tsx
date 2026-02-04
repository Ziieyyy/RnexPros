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
  CheckCircle,
  AlertCircle,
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
import { LoadingStates } from "@/components/shared/LoadingStates";

// Define interfaces for our data structures
interface Stat {
  title: string;
  value: string;
  icon: React.ElementType;
}
interface Schedule {
  id: number;
  name: string;
  status: string;
  dueDate: string;
  progress: number;
}
interface RecentLog {
  id: number;
  job_title: string;
  user_name: string;
  date: string;
  status: 'approved' | 'pending' | 'rejected';
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user, authReady } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [stats, setStats] = useState<Stat[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [recentLogs, setRecentLogs] = useState<RecentLog[]>([]);

  useEffect(() => {
    // Only fetch data once auth is ready and we have a user
    if (!authReady || !user) {
      if (authReady) setLoading(false); // If auth is ready but no user, stop loading
      return;
    }

    const fetchDashboardData = async () => {
      setLoading(true);
      setError(null);
      try {
        // Using a single RPC call to fetch all dashboard data at once for efficiency
        // Fallback to manual fetching if RPC fails
        let data;
        try {
          const { data: rpcData, error: rpcError } = await supabase.rpc('get_dashboard_data');
          if (rpcError) throw rpcError;
          data = rpcData;
        } catch (rpcError: any) {
          console.warn('RPC get_dashboard_data failed, falling back to manual fetch:', rpcError);

          // Manual fallback fetch
          const [
            { count: active_jobs_count },
            { count: pending_logs_count },
            { count: total_users_count },
            { data: jobsData },
            { data: schedulesData },
            { data: logsData }
          ] = await Promise.all([
            supabase.from('jobs').select('*', { count: 'exact', head: true }).not('status', 'in', '("completed","cancelled")'),
            supabase.from('daily_logs').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
            supabase.from('users').select('*', { count: 'exact', head: true }),
            supabase.from('jobs').select('progress').eq('status', 'in-progress'),
            supabase.from('schedules').select('id, name, status, end_date').eq('status', 'active').order('start_date', { ascending: true }).limit(5),
            supabase.from('daily_logs').select('id, date, status, jobs(title), users(name)').order('date', { ascending: false }).limit(5)
          ]);

          const avgProgress = jobsData && jobsData.length > 0
            ? jobsData.reduce((acc, job) => acc + (job.progress || 0), 0) / jobsData.length
            : 0;

          data = {
            active_jobs_count: active_jobs_count || 0,
            pending_logs_count: pending_logs_count || 0,
            total_users_count: total_users_count || 0,
            average_job_progress: avgProgress,
            active_schedules: schedulesData || [],
            recent_logs: logsData?.map((log: any) => ({
              id: log.id,
              date: log.date,
              status: log.status,
              job_title: log.jobs?.title,
              user_name: log.users?.name
            })) || []
          };
        }

        // Set stats
        setStats([
          { title: "Active Jobs", value: data.active_jobs_count, icon: Briefcase },
          { title: "Pending Logs", value: data.pending_logs_count, icon: ClipboardList },
          { title: "Total Users", value: data.total_users_count, icon: Users },
          { title: "Avg. Job Progress", value: `${Math.round(data.average_job_progress || 0)}%`, icon: TrendingUp },
        ]);

        // Set schedules
        setSchedules(data.active_schedules.map((s: any) => ({
          id: s.id,
          name: s.name,
          status: s.status,
          dueDate: new Date(s.end_date).toLocaleDateString(),
          progress: Math.round(s.average_progress || 0),
        })));

        // Set recent logs
        setRecentLogs(data.recent_logs.map((l: any) => ({
          id: l.id,
          job_title: l.job_title,
          user_name: l.user_name,
          date: new Date(l.date).toLocaleDateString(),
          status: l.status,
        })));

      } catch (err: any) {
        console.error('Error fetching dashboard data:', err);
        setError('Failed to load dashboard data. Please try again later.');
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
        <AlertCircle className="mx-auto h-12 w-12 text-destructive" />
        <h2 className="mt-4 text-lg font-medium">Failed to load dashboard</h2>
        <p className="mt-2 text-sm text-muted-foreground">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Welcome back, {user?.name || 'User'}
          </h1>
          <p className="text-muted-foreground">
            Here's what's happening with your projects today.
          </p>
        </div>
        <Button variant="accent" onClick={() => navigate("/daily-logs/add")}>
          <Plus size={18} /> New Daily Log
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card key={stat.title} variant="interactive">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-medium text-muted-foreground">{stat.title}</span>
                <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
                  <stat.icon size={20} className="text-accent" />
                </div>
              </div>
              <div className="text-3xl font-bold text-foreground mb-1">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card variant="elevated">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2"><Calendar size={20} className="text-accent" /> Active Schedules</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => navigate("/jobs")}>View all <ChevronRight size={16} /></Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Project</TableHead><TableHead>Status</TableHead><TableHead>Due Date</TableHead><TableHead>Progress</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
              <TableBody>
                {schedules.map((schedule) => (
                  <TableRow key={schedule.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/jobs/${schedule.id}`)}>
                    <TableCell className="font-medium">{schedule.name}</TableCell>
                    <TableCell><Badge variant={schedule.status === 'completed' ? 'success' : 'in-progress'}>{schedule.status}</Badge></TableCell>
                    <TableCell>{schedule.dueDate}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden max-w-20">
                          <div className="h-full bg-accent rounded-full" style={{ width: `${schedule.progress}%` }} />
                        </div>
                        <span className="text-sm text-muted-foreground">{schedule.progress}%</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right"><Button variant="ghost" size="sm">View <ChevronRight size={14} /></Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg"><Clock size={18} className="text-accent" /> Recent Daily Logs</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => navigate("/daily-logs")}>View all</Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {recentLogs.map((log) => (
              <div key={log.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted cursor-pointer" onClick={() => navigate(`/daily-logs/${log.id}`)}>
                <div className="flex items-center gap-3">
                  {log.status === 'approved' ? <CheckCircle size={18} className="text-success" /> : <AlertCircle size={18} className="text-warning" />}
                  <div>
                    <p className="font-medium text-sm">{log.job_title}</p>
                    <p className="text-xs text-muted-foreground">by {log.user_name} • {log.date}</p>
                  </div>
                </div>
                <Badge variant={log.status === 'approved' ? 'approved' : 'pending'}>{log.status}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
