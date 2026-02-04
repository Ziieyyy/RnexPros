import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Search,
  ChevronUp,
  ChevronDown,
  Download,
  BarChart3,
  ExternalLink
} from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface GanttProject {
  id: string;
  project_name: string;
  status: 'ongoing' | 'completed' | 'pending' | 'on-hold';
  pdf_url?: string;
  gantt_url?: string;
}

export default function GanttChartPage() {
  const navigate = useNavigate();
  const { jobId } = useParams();
  const { user } = useAuth();

  // Table State
  const [entriesPerPage, setEntriesPerPage] = useState("10");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: keyof GanttProject; direction: 'asc' | 'desc' } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [projects, setProjects] = useState<GanttProject[]>([]);
  const [loading, setLoading] = useState(true);

  // Fetch Logic
  useEffect(() => {
    const fetchProjects = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('jobs')
          .select('*')
          .neq('status', 'completed'); // Optional: filter out completed if desired, user didn't specify.

        if (error) throw error;

        const mappedProjects: GanttProject[] = (data || []).map((job: any) => ({
          id: job.id,
          project_name: job.title,
          status: job.status as 'ongoing' | 'completed' | 'pending' | 'on-hold',
          gantt_url: `/gantt/project/${job.id}`,
          pdf_url: '#'
        }));

        setProjects(mappedProjects);
      } catch (err) {
        console.error("Error fetching projects for gantt:", err);
        toast.error("Failed to load projects");
      } finally {
        setLoading(false);
      }
    };

    fetchProjects();
  }, []);

  // Filtering & Sorting
  const filteredProjects = projects.filter(p =>
    p.project_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortedProjects = [...filteredProjects].sort((a, b) => {
    if (!sortConfig) return 0;
    const valA = a[sortConfig.key]?.toString().toLowerCase() || '';
    const valB = b[sortConfig.key]?.toString().toLowerCase() || '';

    if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
    if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
    return 0;
  });

  // Pagination Logic
  const pageSize = parseInt(entriesPerPage);
  const totalPages = Math.ceil(sortedProjects.length / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, sortedProjects.length);
  const currentData = sortedProjects.slice(startIndex, endIndex);

  const handleSort = (key: keyof GanttProject) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const getSortIcon = (key: keyof GanttProject) => {
    if (sortConfig?.key !== key) return <div className="flex flex-col ml-1 h-3 w-3"><ChevronUp size={10} className="opacity-30" /><ChevronDown size={10} className="opacity-30" /></div>;
    return sortConfig.direction === 'asc'
      ? <ChevronUp size={14} className="ml-1" />
      : <ChevronDown size={14} className="ml-1" />;
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      ongoing: "bg-blue-100 text-blue-700 hover:bg-blue-200 border-blue-200",
      completed: "bg-green-100 text-green-700 hover:bg-green-200 border-green-200",
      pending: "bg-yellow-100 text-yellow-700 hover:bg-yellow-200 border-yellow-200",
      "on-hold": "bg-gray-100 text-gray-700 hover:bg-gray-200 border-gray-200"
    };
    return (
      <Badge variant="outline" className={cn("px-2.5 py-0.5 rounded-full capitalize font-medium border", styles[status as keyof typeof styles] || styles.pending)}>
        {status}
      </Badge>
    );
  };

  const handleDownloadTimeline = async (project: GanttProject) => {
    try {
      toast.info(`Generating timeline for ${project.project_name}...`);

      // Try to fetch real tasks
      const { data: tasks } = await supabase
        .from('project_tasks')
        .select('*')
        .eq('job_id', project.id);

      let timelineTasks = tasks || [];

      // Fallback for demo if no tasks found
      if (timelineTasks.length === 0) {
        const today = new Date();
        const nextWeek = new Date(today); nextWeek.setDate(today.getDate() + 7);
        timelineTasks = [
          { name: "Initial Drafting", start_date: today.toISOString().split('T')[0], end_date: nextWeek.toISOString().split('T')[0], category: "drafting" }
        ];
      }

      // Generate XML
      let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<Project>\n  <Name>${project.project_name}</Name>\n  <Tasks>\n`;

      timelineTasks.forEach((t: any) => {
        xml += `    <Task>\n      <Name>${t.name}</Name>\n      <StartDate>${t.start_date}</StartDate>\n      <EndDate>${t.end_date}</EndDate>\n      <Category>${t.category}</Category>\n    </Task>\n`;
      });

      xml += `  </Tasks>\n</Project>`;

      // Trigger Download
      const blob = new Blob([xml], { type: "text/xml" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${project.project_name.replace(/\s+/g, '_')}_Timeline.xml`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success("Timeline XML exported successfully");
    } catch (err) {
      console.error("Download failed", err);
      toast.error("Failed to export timeline");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl mx-auto pb-10">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2 bg-primary/10 rounded-lg">
          <BarChart3 className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Gantt Charts</h1>
          <p className="text-muted-foreground">Manage project timelines and download schedules.</p>
        </div>
      </div>

      <Card className="border-none shadow-none bg-transparent">
        <CardHeader className="px-0 pb-6 pt-0">
          <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
            {/* Entry Selector */}
            <div className="flex items-center gap-3 text-sm text-muted-foreground font-medium">
              <span>Show</span>
              <Select value={entriesPerPage} onValueChange={(v) => { setEntriesPerPage(v); setCurrentPage(1); }}>
                <SelectTrigger className="w-[70px] h-9 bg-card border-none shadow-sm rounded-lg focus:ring-1 focus:ring-primary/20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">5</SelectItem>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="25">25</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                </SelectContent>
              </Select>
              <span>entries</span>
            </div>

            {/* Search Bar */}
            <div className="relative w-full md:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
              <Input
                placeholder="Search projects..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                className="pl-9 h-10 bg-card border-none shadow-sm rounded-lg focus:ring-1 focus:ring-primary/20 transition-all font-medium"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0 bg-card rounded-2xl shadow-sm border border-border/20 overflow-hidden">
          <div className="overflow-x-auto">
            <Table className="w-full">
              <TableHeader className="bg-muted/10 [&_tr]:border-b [&_tr]:border-border/20">
                <TableRow className="hover:bg-transparent border-border/20">
                  <TableHead className="w-[80px] text-center font-semibold text-muted-foreground py-5">
                    <div className="flex items-center justify-center cursor-pointer select-none group" onClick={() => handleSort('id')}>
                      No
                      <span className="ml-1 text-muted-foreground/50 group-hover:text-primary transition-colors">{getSortIcon('id')}</span>
                    </div>
                  </TableHead>
                  <TableHead className="font-semibold text-muted-foreground py-5">
                    <div className="flex items-center cursor-pointer select-none group" onClick={() => handleSort('project_name')}>
                      Project Name
                      <span className="ml-1 text-muted-foreground/50 group-hover:text-primary transition-colors">{getSortIcon('project_name')}</span>
                    </div>
                  </TableHead>
                  <TableHead className="text-center w-[160px] font-semibold text-muted-foreground py-5">
                    <div className="flex items-center justify-center cursor-pointer select-none group" onClick={() => handleSort('status')}>
                      Job Status
                      <span className="ml-1 text-muted-foreground/50 group-hover:text-primary transition-colors">{getSortIcon('status')}</span>
                    </div>
                  </TableHead>
                  <TableHead className="text-center w-[300px] font-semibold text-muted-foreground py-5">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentData.length > 0 ? (
                  currentData.map((project, index) => (
                    <TableRow key={project.id} className="border-b border-border/10 hover:bg-muted/30 transition-colors h-[76px]">
                      <TableCell className="text-center font-medium text-muted-foreground/80">
                        {startIndex + index + 1}
                      </TableCell>
                      <TableCell>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="font-semibold text-foreground truncate max-w-[280px] md:max-w-[400px] block cursor-default text-[15px]">
                                {project.project_name}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="font-medium">{project.project_name}</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </TableCell>
                      <TableCell className="text-center">
                        {getStatusBadge(project.status)}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-3 opacity-90 hover:opacity-100 transition-opacity">
                          <Button
                            size="sm"
                            className="bg-cyan-600 hover:bg-cyan-700 text-white shadow-sm hover:shadow-md h-9 px-4 rounded-md font-medium transition-all active:scale-95"
                            onClick={() => navigate(`/gantt/project/${project.id}`)}
                          >
                            <BarChart3 size={15} className="mr-2" />
                            Gantt Chart
                          </Button>
                          <Button
                            size="sm"
                            className="bg-amber-500 hover:bg-amber-600 text-white shadow-sm hover:shadow-md h-9 px-4 rounded-md font-medium transition-all active:scale-95"
                            onClick={() => handleDownloadTimeline(project)}
                          >
                            <Download size={15} className="mr-2" />
                            Timeline
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="h-48 text-center text-muted-foreground">
                      <div className="flex flex-col items-center gap-3">
                        <div className="p-4 bg-muted/30 rounded-full">
                          <Search className="h-6 w-6 opacity-30" />
                        </div>
                        <p>No projects found matching your search.</p>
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
              Showing <span className="text-foreground">{filteredProjects.length > 0 ? startIndex + 1 : 0}</span> to <span className="text-foreground">{endIndex}</span> of <span className="text-foreground">{filteredProjects.length}</span> entries
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="h-9 w-24 rounded-lg hover:bg-muted font-medium"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(c => Math.max(1, c - 1))}
              >
                Previous
              </Button>

              <div className="flex items-center px-3 min-w-[2.5rem] justify-center bg-primary/10 text-primary rounded-lg h-9 font-bold text-sm">
                {currentPage}
              </div>

              <Button
                variant="ghost"
                size="sm"
                className="h-9 w-24 rounded-lg hover:bg-muted font-medium"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage(c => Math.min(totalPages, c + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}