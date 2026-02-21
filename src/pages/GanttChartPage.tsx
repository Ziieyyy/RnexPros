import { useMemo, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Download,
  BarChart3,
  GitBranch,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/shared/LoadingStates";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { supabase } from "@/lib/supabase";
import { scheduleItemUtils, ScheduleItem } from "@/lib/supabase-schedule-items";
import { toast } from "sonner";

interface ProjectWithSchedule {
  id: string;
  title: string;
  status: string;
  start_date: string | null;
  end_date: string | null;
}

// ──────────────────────────────────────────────
// XML Helpers
// ──────────────────────────────────────────────

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function generateProjectXml(projectTitle: string, items: ScheduleItem[]): string {
  const now = new Date().toISOString().replace('Z', '');

  let xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`;
  xml += `<Project xmlns="http://schemas.microsoft.com/project">\n`;
  xml += `  <Name>${escapeXml(projectTitle)}</Name>\n`;
  xml += `  <CreationDate>${now}</CreationDate>\n`;
  xml += `  <LastSaved>${now}</LastSaved>\n`;
  xml += `  <ScheduleFromStart>1</ScheduleFromStart>\n`;
  xml += `  <CalendarUID>1</CalendarUID>\n`;

  xml += `  <Calendars>\n`;
  xml += `    <Calendar>\n`;
  xml += `      <UID>1</UID>\n`;
  xml += `      <Name>Standard</Name>\n`;
  xml += `      <IsBaseCalendar>1</IsBaseCalendar>\n`;
  xml += `    </Calendar>\n`;
  xml += `  </Calendars>\n`;

  xml += `  <Tasks>\n`;

  xml += `    <Task>\n`;
  xml += `      <UID>0</UID>\n`;
  xml += `      <ID>0</ID>\n`;
  xml += `      <Name>${escapeXml(projectTitle)}</Name>\n`;
  xml += `      <Type>1</Type>\n`;
  xml += `      <IsNull>0</IsNull>\n`;
  xml += `      <OutlineLevel>0</OutlineLevel>\n`;
  xml += `      <Summary>1</Summary>\n`;
  xml += `    </Task>\n`;

  items.forEach((item, index) => {
    const uid = index + 1;
    const startDate = new Date(item.start_date).toISOString().replace('Z', '');
    const endDate = new Date(item.end_date).toISOString().replace('Z', '');
    let percentComplete = 0;
    if (item.status === 'completed') percentComplete = 100;
    else if (item.status === 'in-progress') percentComplete = 50;

    xml += `    <Task>\n`;
    xml += `      <UID>${uid}</UID>\n`;
    xml += `      <ID>${uid}</ID>\n`;
    xml += `      <Name>${escapeXml(item.title)}</Name>\n`;
    xml += `      <Start>${startDate}</Start>\n`;
    xml += `      <Finish>${endDate}</Finish>\n`;
    xml += `      <PercentComplete>${percentComplete}</PercentComplete>\n`;
    xml += `      <OutlineLevel>1</OutlineLevel>\n`;
    xml += `      <Summary>0</Summary>\n`;
    if (item.description) {
      xml += `      <Notes>${escapeXml(item.description)}</Notes>\n`;
    }
    xml += `    </Task>\n`;
  });

  xml += `  </Tasks>\n`;
  xml += `</Project>\n`;

  return xml;
}

async function handleDownloadXml(project: ProjectWithSchedule) {
  try {
    const items = await scheduleItemUtils.fetchScheduleItemsForJob(project.id);
    const xml = generateProjectXml(project.title, items);
    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.replace(/[^a-zA-Z0-9]/g, '_')}_schedule.xml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Downloaded XML for "${project.title}"`);
  } catch (err: any) {
    console.error('Error downloading XML:', err);
    toast.error('Failed to download XML. Please try again.');
  }
}

// ──────────────────────────────────────────────
// Main Page Component
// ──────────────────────────────────────────────

export default function GanttChartPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  // Table State
  const [entriesPerPage, setEntriesPerPage] = useState("10");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Data fetching states
  const [isLoading, setIsLoading] = useState(true);
  const [projects, setProjects] = useState<ProjectWithSchedule[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Fetch jobs (projects) from database
  useEffect(() => {
    const fetchJobs = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const { data, error: fetchError } = await supabase
          .from('jobs')
          .select('id, title, status, start_date, end_date')
          .order('title', { ascending: true });

        if (fetchError) throw fetchError;

        setProjects(
          (data || []).map((job: any) => ({
            id: job.id,
            title: job.title,
            status: job.status || 'pending',
            start_date: job.start_date,
            end_date: job.end_date,
          }))
        );
      } catch (err: any) {
        console.error('Error fetching jobs:', err);
        setError(err.message || 'Failed to load projects. Please try again.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchJobs();
  }, []);

  const normalizeStatus = (status: string): string => {
    const statusMap: Record<string, string> = {
      'pending': 'pending',
      'active': 'ongoing',
      'in-progress': 'ongoing',
      'completed': 'completed',
      'on-hold': 'on-hold',
    };
    return statusMap[status] || 'pending';
  };

  const pageSize = useMemo(() => parseInt(entriesPerPage), [entriesPerPage]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(p => p.title.toLowerCase().includes(q));
  }, [projects, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredProjects.length / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filteredProjects.length);
  const currentData = filteredProjects.slice(startIndex, endIndex);

  const getStatusBadge = (status: string) => {
    const normalized = normalizeStatus(status);
    const styles: Record<string, string> = {
      ongoing: "bg-blue-100 text-blue-700 hover:bg-blue-200 border-blue-200",
      completed: "bg-green-100 text-green-700 hover:bg-green-200 border-green-200",
      pending: "bg-yellow-100 text-yellow-700 hover:bg-yellow-200 border-yellow-200",
      "on-hold": "bg-gray-100 text-gray-700 hover:bg-gray-200 border-gray-200",
    };
    const label = normalized === 'on-hold' ? 'On Hold' : normalized.charAt(0).toUpperCase() + normalized.slice(1);
    return (
      <Badge variant="outline" className={cn("px-2.5 py-0.5 rounded-full capitalize font-medium border", styles[normalized] || styles.pending)}>
        {label}
      </Badge>
    );
  };

  const retryFetch = () => {
    setIsLoading(true);
    setError(null);

    supabase
      .from('jobs')
      .select('id, title, status, start_date, end_date')
      .order('title', { ascending: true })
      .then(({ data, error: fetchError }) => {
        if (fetchError) throw fetchError;
        setProjects(
          (data || []).map((job: any) => ({
            id: job.id,
            title: job.title,
            status: job.status || 'pending',
            start_date: job.start_date,
            end_date: job.end_date,
          }))
        );
      })
      .catch((err: any) => {
        console.error('Error fetching jobs:', err);
        setError(err.message || 'Failed to load projects. Please try again.');
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  const hasProjects = projects.length > 0;
  const hasSearch = searchQuery.trim().length > 0;
  const hasResults = filteredProjects.length > 0;
  const showingFrom = filteredProjects.length === 0 ? 0 : startIndex + 1;
  const showingTo = endIndex;

  const pages = useMemo(() => {
    const maxButtons = 5;
    if (totalPages <= maxButtons) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, start + maxButtons - 1);
    const adjustedStart = Math.max(1, end - maxButtons + 1);
    return Array.from({ length: end - adjustedStart + 1 }, (_, i) => adjustedStart + i);
  }, [currentPage, totalPages]);

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl mx-auto pb-10">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary/10 rounded-lg">
              <BarChart3 className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground">Gantt Charts</h1>
              <p className="text-muted-foreground mt-1">View project schedules and download as XML.</p>
            </div>
          </div>
        </div>
      </div>

      <Card variant="elevated">
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <CardTitle className="text-lg">Project Schedules</CardTitle>

          <div className="flex flex-col md:flex-row md:items-center gap-4 w-full md:w-auto">
            <div className="flex items-center gap-3 text-sm text-muted-foreground font-medium">
              <span>Show</span>
              <Select
                value={entriesPerPage}
                onValueChange={(v) => {
                  setEntriesPerPage(v);
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className="w-[72px] h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">5</SelectItem>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="25">25</SelectItem>
                </SelectContent>
              </Select>
              <span>entries</span>
            </div>

            <div className="relative w-full md:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
              <Input
                placeholder="Search projects..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {/* Error Banner */}
          {error && (
            <div className="m-4 border border-destructive/30 bg-destructive/10 text-destructive rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertCircle size={20} className="flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium">Error Loading Projects</p>
                  <p className="text-sm mt-1">{error}</p>
                </div>
                <Button variant="outline" size="sm" onClick={retryFetch}>
                  Retry
                </Button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <Table className="w-full">
              <TableHeader className="bg-muted/10">
                <TableRow>
                  <TableHead className="font-semibold text-muted-foreground">Project Name</TableHead>
                  <TableHead className="w-[160px] text-center font-semibold text-muted-foreground">Status</TableHead>
                  <TableHead className="w-[320px] text-center font-semibold text-muted-foreground">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: pageSize }).map((_, idx) => (
                    <TableRow key={idx} className="h-[72px]">
                      <TableCell>
                        <Skeleton className="h-4 w-56" />
                        <Skeleton className="h-3 w-40 mt-2" />
                      </TableCell>
                      <TableCell className="text-center">
                        <Skeleton className="h-6 w-24 mx-auto rounded-full" />
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-2">
                          <Skeleton className="h-9 w-32 rounded-md" />
                          <Skeleton className="h-9 w-28 rounded-md" />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : currentData.length > 0 ? (
                  currentData.map((project) => (
                    <TableRow key={project.id} className="h-[76px]">
                      <TableCell>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="min-w-0">
                                <p className="font-semibold text-foreground truncate">{project.title}</p>
                                {project.start_date && project.end_date && (
                                  <p className="text-xs text-muted-foreground mt-0.5">
                                    {new Date(project.start_date).toLocaleDateString()} — {new Date(project.end_date).toLocaleDateString()}
                                  </p>
                                )}
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="font-medium">{project.title}</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </TableCell>
                      <TableCell className="text-center">{getStatusBadge(project.status)}</TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-2">
                          <Button
                            size="sm"
                            variant="accent"
                            onClick={() => navigate(`/gantt/schedule/${project.id}`)}
                          >
                            <BarChart3 size={16} className="mr-1.5" />
                            View Gantt Chart
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDownloadXml(project)}
                          >
                            <Download size={16} className="mr-1.5" />
                            Download XML
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={3} className="h-56 text-center text-muted-foreground">
                      <div className="flex flex-col items-center gap-3">
                        <div className="p-4 bg-muted/30 rounded-full">
                          <GitBranch className="h-6 w-6 opacity-40" />
                        </div>

                        {!hasProjects ? (
                          <>
                            <p className="font-semibold text-foreground">No projects available</p>
                            <p className="text-sm text-muted-foreground">
                              Create a project first to view its Gantt chart.
                            </p>
                          </>
                        ) : hasSearch && !hasResults ? (
                          <>
                            <p className="font-semibold text-foreground">No projects match your search</p>
                            <p className="text-sm text-muted-foreground">Try a different keyword.</p>
                          </>
                        ) : (
                          <>
                            <p className="font-semibold text-foreground">No projects available</p>
                            <p className="text-sm text-muted-foreground">
                              Create a project first to view its Gantt chart.
                            </p>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination Footer */}
          <div className="p-4 border-t border-border/10 flex flex-col sm:flex-row justify-between items-center gap-4 text-sm bg-muted/5">
            <div className="text-muted-foreground text-center sm:text-left font-medium">
              Showing <span className="text-foreground">{showingFrom}</span> to <span className="text-foreground">{showingTo}</span> of{' '}
              <span className="text-foreground">{filteredProjects.length}</span> entries
            </div>

            <Pagination className="justify-end sm:mx-0">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      setCurrentPage((p) => Math.max(1, p - 1));
                    }}
                    aria-disabled={currentPage === 1}
                    className={cn(currentPage === 1 && "pointer-events-none opacity-50")}
                  />
                </PaginationItem>

                {pages.map((p) => (
                  <PaginationItem key={p}>
                    <PaginationLink
                      href="#"
                      isActive={p === currentPage}
                      onClick={(e) => {
                        e.preventDefault();
                        setCurrentPage(p);
                      }}
                    >
                      {p}
                    </PaginationLink>
                  </PaginationItem>
                ))}

                <PaginationItem>
                  <PaginationNext
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      setCurrentPage((p) => Math.min(totalPages, p + 1));
                    }}
                    aria-disabled={currentPage === totalPages}
                    className={cn(currentPage === totalPages && "pointer-events-none opacity-50")}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}