import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import {
  ArrowLeft,
  Search,
  Filter,
  Calendar,
  User,
  Eye,
  Plus,
  Download,
  FileText
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/shared/EmptyState";
import { supabaseUtils } from "@/lib/supabase-utils";
import { useAuth } from "@/contexts/AuthContext";

export default function DailyLogHistoryPage() {
  const navigate = useNavigate();
  const { jobId } = useParams();
  const { user } = useAuth(); // Get user for role checks
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dailyLogs, setDailyLogs] = useState([]);
  const [jobDetails, setJobDetails] = useState({
    id: "",
    name: "Loading...",
    client: "Loading...",
    status: "loading",
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);

        // Fetch job details
        const { data: jobData, error: jobError } = await supabase
          .from('jobs')
          .select('*')
          .eq('id', jobId)
          .single();

        if (jobError) throw jobError;

        setJobDetails({
          id: jobData.id,
          name: jobData.title,
          client: jobData.client,
          status: jobData.status,
        });

        // Fetch daily logs
        const logsData = await supabaseUtils.fetchDailyLogsByJob(jobId);

        // Transform the data to match the existing UI structure
        const transformedLogs = logsData.map(log => ({
          id: log.id,
          date: log.date,
          author: log.user?.name || 'Unknown',
          role: log.user?.role || 'Worker',
          status: log.status,
          logType: log.log_type as 'subcon' | 'client' | 'general', // Explicit Cast
          progressStatus: log.progress_status,
          weather: log.weather_condition ? `${log.weather_condition}, ${log.temperature || ''}` : 'N/A',
          workersOnSite: log.workers_on_site,
          // Show Work Done for SubCon, Summary for Client
          summary: log.log_type === 'subcon' ? (log.work_done || log.summary) : log.summary,
        }));

        setDailyLogs(transformedLogs);
      } catch (err) {
        console.error('Error fetching data:', err);
        setError('Failed to load data');
      } finally {
        setIsLoading(false);
      }
    };

    if (jobId) {
      fetchData();
    }
  }, [jobId]);

  const filteredLogs = dailyLogs.filter((log) => {
    const matchesSearch =
      log.author.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.summary && log.summary.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus =
      statusFilter === "all" || log.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const isMainContractor = user?.role === 'Main-Contractor';
  const canCreateLog = !isMainContractor; // Only SubCon and Coordinator allowed

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/jobs/${jobId}`)}
          >
            <ArrowLeft size={20} />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-foreground">
                {jobDetails.name}
              </h1>
              <Badge variant={jobDetails.status === 'completed' ? 'approved' : jobDetails.status === 'in-progress' ? 'in-progress' : 'pending'}>
                {jobDetails.status === 'in-progress' ? 'In Progress' : jobDetails.status.charAt(0).toUpperCase() + jobDetails.status.slice(1)}
              </Badge>
            </div>
            <p className="text-muted-foreground">
              Daily Log History • {jobDetails.client}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <Download size={16} />
            Export
          </Button>
          {canCreateLog && (
            <Button variant="accent" onClick={() => navigate(`/jobs/${jobId}/logs/add`)}>
              <Plus size={16} />
              New Log
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search logs by author or content..."
                icon={<Search size={16} />}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-40">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
            <Select value={dateRange} onValueChange={setDateRange}>
              <SelectTrigger className="w-full md:w-40">
                <SelectValue placeholder="Date Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="week">This Week</SelectItem>
                <SelectItem value="month">This Month</SelectItem>
                <SelectItem value="quarter">This Quarter</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Logs Table */}
      {filteredLogs.length === 0 ? (
        isMainContractor && dailyLogs.length === 0 ? (
          // Main-Contractor Empty State (No Logs at all)
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
            <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mb-6">
              <FileText size={36} className="text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">
              No Daily Logs Available
            </h3>
            <p className="text-muted-foreground max-w-sm mb-6">
              Daily logs will appear here once Sub-Contractors submit site updates or Project Coordinators publish client reports.
            </p>
            <Button variant="accent" onClick={() => navigate('/jobs')}>
              View Jobs
            </Button>
          </div>
        ) : (
          // Default Empty State (Or Search Empty)
          <EmptyState
            type={dailyLogs.length === 0 ? "logs" : "search"} // Use 'search' type if we have logs but filter hid them
            onAction={canCreateLog ? () => navigate(`/jobs/${jobId}/logs/add`) : undefined}
            actionLabel={canCreateLog ? undefined : "Clear Search"}
          // If we have logs but search results are empty, onAction should be clear search.
          // If no logs, and CANNOT create logs (e.g. Client view), we should probably show 'Nothing here'.
          // But existing EmptyState handles 'logs' type with 'Add Daily Log' button.
          // We need to override action if canCreateLog is false.
          />
        )
      ) : (
        <Card variant="elevated">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Author</TableHead>
                    <TableHead>Content / Status</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.map((log) => (
                    <TableRow
                      key={log.id}
                      className="cursor-pointer"
                      onClick={() => navigate(`/daily-logs/${log.id}`)}
                    >
                      <TableCell>
                        <Badge variant="outline" className={log.logType === 'subcon' ? "border-blue-200 text-blue-700 bg-blue-50" : "border-purple-200 text-purple-700 bg-purple-50"}>
                          {log.logType === 'subcon' ? 'Site Report' : 'Client Update'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Calendar size={14} className="text-muted-foreground" />
                          <span className="font-medium">{log.date}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <User size={14} className="text-primary" />
                          </div>
                          <div>
                            <p className="font-medium text-sm">{log.author}</p>
                            <p className="text-xs text-muted-foreground">
                              {log.role}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <div className="flex flex-col gap-1">
                          {log.logType === 'client' && log.progressStatus && (
                            <Badge className={`w-fit ${log.progressStatus === 'Delayed' ? 'bg-destructive' : 'bg-green-600'}`}>
                              {log.progressStatus}
                            </Badge>
                          )}
                          <p className="truncate text-muted-foreground text-sm">
                            {log.summary}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            log.status === "approved"
                              ? "approved"
                              : log.status === "rejected"
                                ? "rejected"
                                : "pending"
                          }
                        >
                          {log.status.charAt(0).toUpperCase() +
                            log.status.slice(1)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm">
                          <Eye size={14} />
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
