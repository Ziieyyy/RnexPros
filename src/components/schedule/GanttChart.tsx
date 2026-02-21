import { useMemo } from 'react';
import { ScheduleItem } from '@/lib/supabase-schedule-items';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface GanttChartProps {
  scheduleItems: ScheduleItem[];
  onTaskClick?: (item: ScheduleItem) => void;
}

export function GanttChart({ scheduleItems, onTaskClick }: GanttChartProps) {
  const { startDate, endDate, totalDays, tasks } = useMemo(() => {
    if (scheduleItems.length === 0) {
      return { startDate: new Date(), endDate: new Date(), totalDays: 0, tasks: [] };
    }

    // Find earliest and latest dates
    const dates = scheduleItems.flatMap(item => [
      new Date(item.start_date),
      new Date(item.end_date)
    ]);
    
    const minDate = new Date(Math.min(...dates.map(d => d.getTime())));
    const maxDate = new Date(Math.max(...dates.map(d => d.getTime())));
    
    // Add padding
    minDate.setDate(minDate.getDate() - 2);
    maxDate.setDate(maxDate.getDate() + 2);
    
    const totalDays = Math.ceil((maxDate.getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24));

    // Calculate task positions
    const tasks = scheduleItems.map(item => {
      const taskStart = new Date(item.start_date);
      const taskEnd = new Date(item.end_date);
      
      const startOffset = Math.ceil((taskStart.getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24));
      const duration = Math.ceil((taskEnd.getTime() - taskStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      
      return {
        ...item,
        startOffset,
        duration,
        startPercent: (startOffset / totalDays) * 100,
        widthPercent: (duration / totalDays) * 100,
      };
    });

    return { startDate: minDate, endDate: maxDate, totalDays, tasks };
  }, [scheduleItems]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-500 hover:bg-green-600';
      case 'in-progress':
        return 'bg-blue-500 hover:bg-blue-600';
      case 'pending':
        return 'bg-yellow-500 hover:bg-yellow-600';
      default:
        return 'bg-gray-500 hover:bg-gray-600';
    }
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-700 border-green-200';
      case 'in-progress':
        return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'pending':
        return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  if (scheduleItems.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Gantt Chart</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 text-muted-foreground">
            No schedule items to display. Create some tasks to see the Gantt chart.
          </div>
        </CardContent>
      </Card>
    );
  }

  // Generate month markers
  const months: { label: string; position: number }[] = [];
  const currentMonth = new Date(startDate);
  while (currentMonth <= endDate) {
    const monthStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    if (monthStart >= startDate) {
      const offset = Math.ceil((monthStart.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      months.push({
        label: monthStart.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        position: (offset / totalDays) * 100,
      });
    }
    currentMonth.setMonth(currentMonth.getMonth() + 1);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Gantt Chart</CardTitle>
        <p className="text-sm text-muted-foreground">
          {formatDate(startDate)} - {formatDate(endDate)} ({totalDays} days)
        </p>
      </CardHeader>
      <CardContent>
        <div className="space-y-1">
          {/* Timeline header */}
          <div className="relative h-8 border-b border-border mb-4">
            {months.map((month, idx) => (
              <div
                key={idx}
                className="absolute top-0 text-xs text-muted-foreground font-medium"
                style={{ left: `${month.position}%` }}
              >
                {month.label}
              </div>
            ))}
          </div>

          {/* Task rows */}
          {tasks.map((task) => (
            <div key={task.id} className="group">
              <div className="flex items-center gap-4 py-2 hover:bg-muted/50 rounded-lg px-2 transition-colors">
                {/* Task name */}
                <div className="w-48 flex-shrink-0">
                  <div className="font-medium text-sm truncate">{task.title}</div>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant="outline" className={cn('text-xs', getStatusBadgeColor(task.status))}>
                      {task.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {task.duration} day{task.duration !== 1 ? 's' : ''}
                    </span>
                  </div>
                </div>

                {/* Gantt bar */}
                <div className="flex-1 relative h-10">
                  <div
                    className={cn(
                      'absolute h-8 rounded cursor-pointer transition-all',
                      getStatusColor(task.status),
                      'flex items-center justify-center text-white text-xs font-medium',
                      'shadow-sm group-hover:shadow-md'
                    )}
                    style={{
                      left: `${task.startPercent}%`,
                      width: `${task.widthPercent}%`,
                      minWidth: '40px',
                    }}
                    onClick={() => onTaskClick?.(task)}
                    title={`${task.title}\n${formatDate(new Date(task.start_date))} - ${formatDate(new Date(task.end_date))}`}
                  >
                    <span className="truncate px-2">{task.title}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
