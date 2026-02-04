import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Filter, Layers, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { supabase } from "@/lib/supabase"; // Added import

// Types
interface Task {
  id: string;
  name: string;
  project: string;
  startDate: Date;
  endDate: Date;
  category: 'drafting' | 'extension' | 'other';
}

interface Project {
  id: string;
  title: string;
}

// Mock Data
const MOCK_TASKS: Task[] = [
  {
    id: '1',
    name: 'Foundation Drafting',
    project: 'Klang Project', // Ensure this matches a real project title if possible, or keep as mock for now
    startDate: new Date(2026, 1, 3), // Feb 3 2026
    endDate: new Date(2026, 1, 14),
    category: 'drafting'
  },
  {
    id: '4',
    name: 'Architectural Review',
    project: 'Klang Project',
    startDate: new Date(2026, 1, 25),
    endDate: new Date(2026, 2, 5), // Crosses month
    category: 'drafting'
  }
];

export default function SchedulePage() {
  const [currentDate, setCurrentDate] = useState(new Date(2026, 1, 4)); // Feb 4, 2026 (based on prompt context)
  const [selectedProject, setSelectedProject] = useState("all");
  const [tasks, setTasks] = useState<Task[]>(MOCK_TASKS);
  const [projects, setProjects] = useState<Project[]>([]); // Real projects state

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const { data, error } = await supabase
          .from('jobs')
          .select('id, title')
          .neq('status', 'completed')
          .order('title');

        if (error) throw error;
        setProjects(data || []);
      } catch (err) {
        console.error("Error fetching projects:", err);
      }
    };
    fetchProjects();
  }, []);

  // Calendar Logic
  const getDaysInMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (date: Date) => {
    // 0 = Sunday, 1 = Monday. We want Monday start.
    const day = new Date(date.getFullYear(), date.getMonth(), 1).getDay();
    return day === 0 ? 6 : day - 1; // Convert to Mon=0, Sun=6
  };

  const navigation = {
    prevMonth: () => {
      setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    },
    nextMonth: () => {
      setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
    },
    today: () => {
      setCurrentDate(new Date(2026, 1, 4)); // Reset to "Today" (Prompt Context)
    },
    selectMonth: (value: string) => {
      const [year, month] = value.split('-').map(Number);
      setCurrentDate(new Date(year, month - 1, 1));
    }
  };

  const filteredTasks = tasks.filter(t => selectedProject === "all" || t.project === selectedProject);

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
      const isToday = day === 4 && currentDate.getMonth() === 1 && currentDate.getFullYear() === 2026; // Hardcoded "Today" check

      // Find tasks for this day
      const daysTasks = filteredTasks.filter(task => {
        // Simple overlap check: date >= start && date <= end
        // Normalize time to avoid issues
        const d = new Date(date); d.setHours(0, 0, 0, 0);
        const s = new Date(task.startDate); s.setHours(0, 0, 0, 0);
        const e = new Date(task.endDate); e.setHours(23, 59, 59, 999);
        return d >= s && d <= e;
      });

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
            {daysTasks.map((task, i) => {
              // Determine if this is the start of the task bar (for valid border radius)
              const d = new Date(date); d.setHours(0, 0, 0, 0);
              const s = new Date(task.startDate); s.setHours(0, 0, 0, 0);
              const isStart = d.getTime() === s.getTime();
              const isFirstInRow = (day === 1) || (startOffset + day - 1) % 7 === 0; // If it's the first day of the week

              const styles = {
                drafting: "bg-purple-600 border-purple-700",
                extension: "bg-teal-500 border-teal-600",
                other: "bg-yellow-500 border-yellow-600"
              };

              return (
                <TooltipProvider key={task.id}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div
                        className={cn(
                          "text-[10px] items-center px-1.5 py-0.5 rounded text-white truncate cursor-pointer shadow-sm hover:opacity-90 transition-opacity",
                          styles[task.category],
                          // Visual fix for spanning tasks:
                          // If it's a continuing task from yesterday and NOT the start of the row, remove left radius
                          // Actually, grid makes this hard without absolute pos. 
                          // Simplified: Just render a block for now. The "span" effect is strictly visual per cell.
                        )}
                      >
                        <span className="font-semibold">{task.name}</span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <div className="text-xs pt-1">
                        <p className="font-bold">{task.name}</p>
                        <p className="text-muted-foreground">{task.project}</p>
                        <p className="mt-1">{task.startDate.toLocaleDateString()} - {task.endDate.toLocaleDateString()}</p>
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

  const monthYearString = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
  const selectValue = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;

  return (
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

        {/* 2. Controls */}
        <div className="flex flex-col sm:flex-row items-center gap-4 bg-card p-2 rounded-xl shadow-sm border">
          {/* Nav Buttons */}
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={navigation.prevMonth}>
              <ChevronLeft size={18} />
            </Button>
            <Button variant="outline" size="sm" onClick={navigation.today}>
              Today
            </Button>
            <Button variant="ghost" size="icon" onClick={navigation.nextMonth}>
              <ChevronRight size={18} />
            </Button>
          </div>

          <div className="h-6 w-px bg-border hidden sm:block"></div>

          {/* Date Picker */}
          <div className="flex items-center gap-2">
            <CalendarIcon size={16} className="text-muted-foreground" />
            <input
              type="month"
              value={selectValue}
              onChange={(e) => navigation.selectMonth(e.target.value)}
              className="bg-transparent text-sm font-medium focus:outline-none cursor-pointer"
            />
          </div>

          <div className="h-6 w-px bg-border hidden sm:block"></div>

          {/* Project Filter */}
          <Select value={selectedProject} onValueChange={setSelectedProject}>
            <SelectTrigger className="w-[180px] border-none bg-transparent shadow-none px-2 h-8">
              <div className="flex items-center gap-2">
                <Filter size={14} className="text-muted-foreground" />
                <SelectValue placeholder="All Projects" />
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Projects</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.title}>{p.title}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 3. Calendar Grid */}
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
        <div className="grid grid-cols-7 bg-background">
          {renderCalendarDays()}
        </div>
      </Card>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground justify-center">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-purple-600"></div>
          <span>Drafting</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-teal-500"></div>
          <span>Extension</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-yellow-500"></div>
          <span>Other</span>
        </div>
      </div>
    </div>
  );
}