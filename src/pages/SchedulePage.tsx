import { useMemo, useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Filter, Layers, FileText } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/shared/LoadingStates";
import { useAuth } from "@/contexts/AuthContext";
import { useParams } from "react-router-dom";
import { clientUpdateUtils, ClientUpdate } from "@/lib/supabase-client-updates";
import ClientUpdateModal from "@/components/client-updates/ClientUpdateModal";
import TaskDetailModal from "@/components/schedule/TaskDetailModal";
import { GanttChart } from "@/components/schedule/GanttChart";
import { useToast } from "@/components/ui/use-toast";
import { supabase } from "@/lib/supabase";
import { scheduleItemUtils, ScheduleItem } from "@/lib/supabase-schedule-items";

// Types
type TaskCategory = 'long_term' | 'short' | 'other' | 'client_update';

interface TaskBar {
  id: string;
  name: string;
  projectId: string;
  projectName: string;
  startDate: Date;
  endDate: Date;
  category: TaskCategory;
  data?: ClientUpdate | ScheduleItem; // Store full data
}

interface ProjectOption {
  id: string;
  name: string;
}

export default function SchedulePage() {
  const today = useMemo(() => new Date(), []);
  const [currentDate, setCurrentDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedProject, setSelectedProject] = useState<string>("all");
  const [isLoading, setIsLoading] = useState(false);
  const [clientUpdates, setClientUpdates] = useState<ClientUpdate[]>([]);
  const [scheduleItems, setScheduleItems] = useState<ScheduleItem[]>([]);
  const [selectedUpdate, setSelectedUpdate] = useState<ClientUpdate | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedScheduleItem, setSelectedScheduleItem] = useState<ScheduleItem | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskModalMode, setTaskModalMode] = useState<'view' | 'create' | 'edit'>('view');
  const [showGanttView] = useState(false);
  
  const { user } = useAuth();
  const { job_id: paramJobId } = useParams();
  
  // Get job_id from URL query parameter
  const searchParams = new URLSearchParams(window.location.search);
  const job_id = paramJobId || searchParams.get('job') || '';
  
  const { toast } = useToast();

  // State for projects (jobs) to populate the filter dropdown
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [tasks] = useState<TaskBar[]>([]);

  // Fetch jobs for the project filter dropdown
  useEffect(() => {
    const fetchJobs = async () => {
      try {
        const { data, error } = await supabase
          .from('jobs')
          .select('id, title')
          .order('title', { ascending: true });

        if (error) throw error;

        const jobOptions: ProjectOption[] = (data || []).map(job => ({
          id: job.id,
          name: job.title,
        }));

        setProjects(jobOptions);
      } catch (error: any) {
        console.error('Error fetching jobs:', error);
        toast({
          title: 'Error',
          description: 'Failed to fetch jobs for filter',
          variant: 'destructive',
        });
      }
    };

    fetchJobs();
  }, [toast]);

  // Fetch client updates for the current month
  useEffect(() => {
    if (job_id) {
      fetchClientUpdates();
    }
  }, [job_id, currentDate]);

  // Fetch schedule items when month or project filter changes
  useEffect(() => {
    fetchScheduleItems();
  }, [currentDate, selectedProject, job_id]);

  const fetchClientUpdates = async () => {
    if (!job_id) return;

    try {
      setIsLoading(true);
      const updates = await clientUpdateUtils.fetchClientUpdatesForMonth(
        job_id,
        currentDate.getFullYear(),
        currentDate.getMonth()
      );
      setClientUpdates(updates);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch client updates',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchScheduleItems = async () => {
    try {
      setIsLoading(true);
      
      // If a specific job is selected via URL, filter by that job
      // Otherwise, use the project filter dropdown
      const filterJobId = job_id || (selectedProject === 'all' ? undefined : selectedProject);
      
      const items = await scheduleItemUtils.fetchScheduleItemsForMonth(
        currentDate.getFullYear(),
        currentDate.getMonth(),
        filterJobId
      );
      setScheduleItems(items);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch schedule items',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateUpdate = () => {
    // If no job is selected and a project filter is active, use that
    const targetJobId = job_id || (selectedProject !== 'all' ? selectedProject : null);
    
    if (!targetJobId) {
      toast({
        title: 'Error',
        description: 'Please select a specific project from the filter to create a client update.',
        variant: 'destructive',
      });
      return;
    }
    setSelectedUpdate(null);
    setIsModalOpen(true);
  };

  const handleViewUpdate = (update: ClientUpdate) => {
    setSelectedUpdate(update);
    setIsModalOpen(true);
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setSelectedUpdate(null);
  };

  const handleModalSuccess = () => {
    fetchClientUpdates();
  };

  const handleViewScheduleItem = (item: ScheduleItem) => {
    setSelectedScheduleItem(item);
    setTaskModalMode('view');
    setIsTaskModalOpen(true);
  };

  const handleEditScheduleItem = () => {
    // Switch from view mode to edit mode
    setTaskModalMode('edit');
  };

  const handleCreateTask = () => {
    console.log('Create task clicked, job_id:', job_id);
    
    // If no job is selected and a project filter is active, use that
    const targetJobId = job_id || (selectedProject !== 'all' ? selectedProject : null);
    
    if (!targetJobId) {
      toast({
        title: 'Error',
        description: 'Please select a specific project from the filter to create a task.',
        variant: 'destructive',
      });
      return;
    }
    setSelectedScheduleItem(null);
    setTaskModalMode('create');
    setIsTaskModalOpen(true);
  };



  const handleTaskModalClose = () => {
    setIsTaskModalOpen(false);
    setSelectedScheduleItem(null);
    setTaskModalMode('view');
  };

  const handleTaskModalSuccess = () => {
    fetchScheduleItems();
  };

  const getDaysInMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();

  const getFirstDayOfMonth = (date: Date) => {
    // JS: 0 = Sunday ... 6 = Saturday. We want Monday = 0.
    const day = new Date(date.getFullYear(), date.getMonth(), 1).getDay();
    return day === 0 ? 6 : day - 1;
  };

  const navigation = {
    prevMonth: () => {
      setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    },
    nextMonth: () => {
      setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
    },
    today: () => {
      setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1));
    },
    selectMonth: (value: string) => {
      const [year, month] = value.split('-').map(Number);
      setCurrentDate(new Date(year, month - 1, 1));
    }
  };

  const filteredTasks = tasks.filter(t => selectedProject === "all" || t.projectId === selectedProject);
  
  // Filter client updates by selected project
  const filteredClientUpdates = selectedProject === "all" 
    ? clientUpdates 
    : clientUpdates.filter(update => update.job_id === selectedProject);

  // Filter schedule items by selected project
  const filteredScheduleItems = selectedProject === "all"
    ? scheduleItems
    : scheduleItems.filter(item => item.job_id === selectedProject);

  const hasAnySchedules = tasks.length > 0 || scheduleItems.length > 0;
  const hasSchedulesForSelectedProject = selectedProject === 'all'
    ? hasAnySchedules
    : (filteredTasks.length > 0 || filteredScheduleItems.length > 0);

  const getTaskColor = (category: TaskCategory, status?: string) => {
    // For schedule items, use status-based coloring
    if (category === 'other' && status) {
      return scheduleItemUtils.getStatusColor(status as ScheduleItem['status']);
    }
    
    switch (category) {
      case 'long_term':
        return 'bg-purple-700 border-purple-800';
      case 'short':
        return 'bg-teal-600 border-teal-700';
      case 'client_update':
        return 'bg-blue-600 border-blue-700';
      default:
        return 'bg-yellow-500 border-yellow-600';
    }
  };

  const renderCalendarDays = () => {
    const totalDays = getDaysInMonth(currentDate);
    const startOffset = getFirstDayOfMonth(currentDate);
    const days = [];

    // Empty cells for offset
    for (let i = 0; i < startOffset; i++) {
      days.push(<div key={`empty-${i}`} className="h-32 bg-muted/20 border-r border-b border-sidebar-border" />);
    }

    // Day cells
    for (let day = 1; day <= totalDays; day++) {
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
      const isToday =
        date.getFullYear() === today.getFullYear() &&
        date.getMonth() === today.getMonth() &&
        date.getDate() === today.getDate();

      // Combine regular tasks with client updates
      const daysTasks = filteredTasks.filter(task => {
        const d = new Date(date); d.setHours(0, 0, 0, 0);
        const s = new Date(task.startDate); s.setHours(0, 0, 0, 0);
        const e = new Date(task.endDate); e.setHours(23, 59, 59, 999);
        return d >= s && d <= e;
      });

      // Add client updates for this day
      const daysClientUpdates = filteredClientUpdates.filter(update => {
        const updateDate = new Date(update.update_date);
        return updateDate.getFullYear() === date.getFullYear() &&
               updateDate.getMonth() === date.getMonth() &&
               updateDate.getDate() === date.getDate();
      });

      // Add schedule items for this day
      const daysScheduleItems = filteredScheduleItems.filter(item => {
        const d = new Date(date); d.setHours(0, 0, 0, 0);
        const s = new Date(item.start_date); s.setHours(0, 0, 0, 0);
        const e = new Date(item.end_date); e.setHours(23, 59, 59, 999);
        return d >= s && d <= e;
      });

      // Convert client updates to TaskBar format
      const clientUpdateTasks: TaskBar[] = daysClientUpdates.map(update => ({
        id: update.id,
        name: `Client Update - ${clientUpdateUtils.getProgressStatusLabel(update.progress_status)}`,
        projectId: update.job_id,
        projectName: 'Current Job',
        startDate: new Date(update.update_date),
        endDate: new Date(update.update_date),
        category: 'client_update' as TaskCategory,
        data: update,
      }));

      // Convert schedule items to TaskBar format
      const scheduleItemTasks: TaskBar[] = daysScheduleItems.map(item => ({
        id: item.id,
        name: item.title,
        projectId: item.job_id,
        projectName: 'Schedule Item',
        startDate: new Date(item.start_date),
        endDate: new Date(item.end_date),
        category: 'other' as TaskCategory,
        data: item, // Store schedule item data
      }));

      const allDayEvents = [...daysTasks, ...clientUpdateTasks, ...scheduleItemTasks];

      days.push(
        <div key={day} className={cn("h-32 p-2 border-r border-b border-sidebar-border relative group transition-colors hover:bg-muted/10", isToday && "bg-blue-50/30")}>
          <div className="flex justify-between items-start mb-1">
            <span className={cn(
              "text-sm font-medium w-7 h-7 flex items-center justify-center rounded-full",
              isToday ? "bg-blue-600 text-white shadow-sm" : "text-muted-foreground"
            )}>
              {day}
            </span>
            {isToday && <span className="text-xs text-blue-600 font-semibold hidden md:inline">Today</span>}
          </div>

          <div className="space-y-1 overflow-y-auto max-h-[calc(100%-2rem)]">
            {allDayEvents.map((task) => {
              // Type guards for different data types
              const isClientUpdate = task.category === 'client_update' && task.data && 'executive_summary' in task.data;
              const isScheduleItem = task.category === 'other' && task.data && 'status' in task.data;
              const scheduleItemStatus = isScheduleItem ? (task.data as ScheduleItem).status : undefined;
              
              return (
                <TooltipProvider key={task.id}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div
                        className={cn(
                          "text-[10px] items-center px-1.5 py-0.5 rounded text-white truncate cursor-pointer shadow-sm hover:opacity-90 transition-opacity flex gap-1",
                          getTaskColor(task.category, scheduleItemStatus)
                        )}
                        onClick={() => {
                          if (isClientUpdate) {
                            handleViewUpdate(task.data as ClientUpdate);
                          } else if (isScheduleItem) {
                            handleViewScheduleItem(task.data as ScheduleItem);
                          }
                        }}
                      >
                        {isClientUpdate && <FileText className="h-3 w-3" />}
                        <span className="font-semibold truncate">{task.name}</span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <div className="text-xs pt-1">
                        <p className="font-bold">{task.name}</p>
                        {isClientUpdate && (
                          <>
                            <p className="text-muted-foreground mt-1">
                              {(task.data as ClientUpdate).executive_summary.substring(0, 100)}
                              {(task.data as ClientUpdate).executive_summary.length > 100 ? '...' : ''}
                            </p>
                            <p className="mt-1 text-xs">Click to view details</p>
                          </>
                        )}
                        {isScheduleItem && (
                          <>
                            <p className="text-muted-foreground mt-1">
                              Status: {scheduleItemUtils.getStatusLabel(scheduleItemStatus!)}
                            </p>
                            {(task.data as ScheduleItem).description && (
                              <p className="text-muted-foreground mt-1">
                                {(task.data as ScheduleItem).description}
                              </p>
                            )}
                            <p className="mt-1">{task.startDate.toLocaleDateString()} - {task.endDate.toLocaleDateString()}</p>
                          </>
                        )}
                        {!isClientUpdate && !isScheduleItem && (
                          <>
                            <p className="text-muted-foreground">{task.projectName}</p>
                            <p className="mt-1">{task.startDate.toLocaleDateString()} - {task.endDate.toLocaleDateString()}</p>
                          </>
                        )}
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              );
            })}
          </div>
        </div>
      );
    }

    // Fill remaining cells
    const remaining = 42 - days.length; // 6 rows * 7 cols
    for (let i = 0; i < remaining; i++) {
      days.push(<div key={`next-${i}`} className="h-32 bg-muted/20 border-r border-b border-sidebar-border" />);
    }

    return days;
  };

  const selectValue = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;

  const renderScheduleContent = () => (
    <div className="space-y-6 animate-fade-in max-w-7xl mx-auto pb-10">
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Schedules</h1>
          </div>
          <p className="text-muted-foreground mt-1">View and track project timelines</p>
        </div>
      </div>

      {/* 2. Controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-card p-3 rounded-xl shadow-sm border">
        {/* Left: Today */}
        <div className="flex items-center justify-start">
          <Button variant="outline" size="sm" onClick={navigation.today}>
            Today
          </Button>
        </div>

        {/* Center: Prev / Month-Year / Next */}
        <div className="flex items-center justify-center gap-2">
          <Button variant="ghost" size="icon" onClick={navigation.prevMonth}>
            <ChevronLeft size={18} />
          </Button>
          <div className="text-sm font-semibold text-foreground min-w-[170px] text-center">
            {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
          </div>
          <Button variant="ghost" size="icon" onClick={navigation.nextMonth}>
            <ChevronRight size={18} />
          </Button>
        </div>

        {/* Right: Filter + Date picker */}
        <div className="flex items-center justify-end gap-2">
          <Select value={selectedProject} onValueChange={setSelectedProject}>
            <SelectTrigger className="w-[200px]">
              <div className="flex items-center gap-2">
                <Filter size={14} className="text-muted-foreground" />
                <SelectValue placeholder="All Projects" />
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Projects</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="hidden lg:flex items-center gap-2">
            <CalendarIcon size={16} className="text-muted-foreground" />
            <input
              type="month"
              value={selectValue}
              onChange={(e) => navigation.selectMonth(e.target.value)}
              className="bg-transparent text-sm font-medium focus:outline-none cursor-pointer border rounded-md px-2 py-1"
            />
          </div>
        </div>
      </div>

      {/* 3. Calendar Grid or Gantt View */}
      {showGanttView ? (
        <GanttChart 
          scheduleItems={scheduleItems}
          onTaskClick={(item) => {
            setSelectedScheduleItem(item);
            setTaskModalMode('view');
            setIsTaskModalOpen(true);
          }}
        />
      ) : (
        <Card className="overflow-hidden border-sidebar-border shadow-md">
          {/* Weekday Header */}
          <div className="grid grid-cols-7 border-b border-sidebar-border bg-muted/40">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
              <div key={day} className="py-2.5 text-center text-sm font-semibold text-muted-foreground border-r border-sidebar-border last:border-0">
                {day}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          {isLoading ? (
            <div className="grid grid-cols-7 bg-background">
              {Array.from({ length: 42 }).map((_, idx) => (
                <div key={idx} className="h-32 p-2 border-r border-b border-sidebar-border">
                  <Skeleton className="h-5 w-7 mb-3" />
                  <Skeleton className="h-3 w-full mb-2" />
                  <Skeleton className="h-3 w-3/4" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-7 bg-background">
              {renderCalendarDays()}
            </div>
          )}
        </Card>
      )}

      {/* Empty States */}
      {!isLoading && !hasSchedulesForSelectedProject && (
        <div className="text-center py-10 bg-muted/20 border border-dashed rounded-lg">
          {selectedProject === 'all' ? (
            <>
              <p className="font-semibold text-foreground">No schedules have been created yet.</p>
              <p className="text-sm text-muted-foreground mt-1">
                Schedules will appear here once they are added to a project.
              </p>
            </>
          ) : (
            <>
              <p className="font-semibold text-foreground">This project has no schedules yet.</p>
              <p className="text-sm text-muted-foreground mt-1">
                Try selecting another project or switch back to All Projects.
              </p>
            </>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground justify-center">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-yellow-500"></div>
          <span>Pending</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-blue-600"></div>
          <span>In Progress / Client Update</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-green-600"></div>
          <span>Completed</span>
        </div>
      </div>

      {/* Client Update Modal */}
      {(job_id || selectedProject !== 'all') && (
        <ClientUpdateModal
          isOpen={isModalOpen}
          onClose={handleModalClose}
          jobId={job_id || selectedProject}
          update={selectedUpdate}
          onSuccess={handleModalSuccess}
        />
      )}

      {/* Task Detail Modal */}
      <TaskDetailModal
        isOpen={isTaskModalOpen}
        onClose={handleTaskModalClose}
        task={selectedScheduleItem}
        jobId={job_id || (selectedProject !== 'all' ? selectedProject : '')}
        mode={taskModalMode}
        onSuccess={handleTaskModalSuccess}
        onEdit={handleEditScheduleItem}
      />
    </div>
  );

  return renderScheduleContent();
}