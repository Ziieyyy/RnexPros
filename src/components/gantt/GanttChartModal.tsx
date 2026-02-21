import { useState, useEffect } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { ganttChartUtils, type GanttChart, type GanttChartTask } from '@/lib/supabase-gantt-charts';

interface Job {
  id: string;
  title: string;
}

interface GanttChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  jobs: Job[];
  editingChart?: GanttChart | null;
}

export default function GanttChartModal({
  isOpen,
  onClose,
  onSuccess,
  jobs,
  editingChart,
}: GanttChartModalProps) {
  const [jobId, setJobId] = useState('');
  const [chartName, setChartName] = useState('');
  const [tasks, setTasks] = useState<GanttChartTask[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Initialize form when editing
  useEffect(() => {
    if (editingChart) {
      setJobId(editingChart.job_id);
      setChartName(editingChart.name);
      setTasks(editingChart.data.tasks || []);
    } else {
      // Reset form for new chart
      setJobId('');
      setChartName('');
      setTasks([]);
    }
  }, [editingChart, isOpen]);

  const addTask = () => {
    const newTask: GanttChartTask = {
      id: `task-${Date.now()}`,
      name: '',
      start_date: new Date().toISOString().split('T')[0],
      end_date: new Date().toISOString().split('T')[0],
      progress: 0,
      dependencies: [],
    };
    setTasks([...tasks, newTask]);
  };

  const removeTask = (taskId: string) => {
    setTasks(tasks.filter((t) => t.id !== taskId));
  };

  const updateTask = (taskId: string, field: keyof GanttChartTask, value: any) => {
    setTasks(
      tasks.map((t) =>
        t.id === taskId ? { ...t, [field]: value } : t
      )
    );
  };

  const toggleDependency = (taskId: string, dependencyId: string) => {
    setTasks(
      tasks.map((t) => {
        if (t.id === taskId) {
          const deps = t.dependencies || [];
          if (deps.includes(dependencyId)) {
            return { ...t, dependencies: deps.filter((d) => d !== dependencyId) };
          } else {
            return { ...t, dependencies: [...deps, dependencyId] };
          }
        }
        return t;
      })
    );
  };

  const validateForm = (): string | null => {
    if (!jobId) return 'Please select a project';
    if (!chartName.trim()) return 'Please enter a chart name';
    if (tasks.length === 0) return 'Please add at least one task';

    for (const task of tasks) {
      if (!task.name.trim()) return 'All tasks must have a name';
      if (!task.start_date) return 'All tasks must have a start date';
      if (!task.end_date) return 'All tasks must have an end date';
      if (new Date(task.end_date) < new Date(task.start_date)) {
        return `Task "${task.name}" has an end date before its start date`;
      }
      if (task.progress < 0 || task.progress > 100) {
        return `Task "${task.name}" progress must be between 0 and 100`;
      }
    }

    return null;
  };

  const handleSubmit = async () => {
    const error = validateForm();
    if (error) {
      toast.error(error);
      return;
    }

    setIsSubmitting(true);

    try {
      const chartData = {
        job_id: jobId,
        name: chartName,
        data: { tasks },
      };

      if (editingChart) {
        await ganttChartUtils.updateGanttChart(editingChart.id, chartData);
        toast.success('Gantt chart updated successfully');
      } else {
        await ganttChartUtils.createGanttChart(chartData);
        toast.success('Gantt chart created successfully');
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      console.error('Error saving gantt chart:', err);
      toast.error(err.message || 'Failed to save gantt chart');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editingChart ? 'Edit Gantt Chart' : 'Create Gantt Chart'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Project Selection */}
          <div className="space-y-2">
            <Label htmlFor="project">Project *</Label>
            <Select
              value={jobId}
              onValueChange={setJobId}
              disabled={!!editingChart}
            >
              <SelectTrigger id="project">
                <SelectValue placeholder="Select a project" />
              </SelectTrigger>
              <SelectContent>
                {jobs.map((job) => (
                  <SelectItem key={job.id} value={job.id}>
                    {job.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Chart Name */}
          <div className="space-y-2">
            <Label htmlFor="chartName">Chart Name *</Label>
            <Input
              id="chartName"
              value={chartName}
              onChange={(e) => setChartName(e.target.value)}
              placeholder="e.g., Project Timeline"
            />
          </div>

          {/* Tasks Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Tasks *</Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={addTask}
              >
                <Plus size={16} className="mr-2" />
                Add Task
              </Button>
            </div>

            {tasks.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground border rounded-lg bg-muted/5">
                <p>No tasks added yet</p>
                <p className="text-sm mt-1">Click "Add Task" to create your first task</p>
              </div>
            ) : (
              <div className="space-y-4">
                {tasks.map((task, index) => (
                  <div
                    key={task.id}
                    className="border rounded-lg p-4 space-y-3 bg-muted/5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-muted-foreground">
                        Task {index + 1}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => removeTask(task.id)}
                      >
                        <Trash2 size={16} className="text-destructive" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="col-span-2">
                        <Label htmlFor={`task-name-${task.id}`}>Task Name *</Label>
                        <Input
                          id={`task-name-${task.id}`}
                          value={task.name}
                          onChange={(e) =>
                            updateTask(task.id, 'name', e.target.value)
                          }
                          placeholder="e.g., Design Phase"
                        />
                      </div>

                      <div>
                        <Label htmlFor={`task-start-${task.id}`}>Start Date *</Label>
                        <Input
                          id={`task-start-${task.id}`}
                          type="date"
                          value={task.start_date}
                          onChange={(e) =>
                            updateTask(task.id, 'start_date', e.target.value)
                          }
                        />
                      </div>

                      <div>
                        <Label htmlFor={`task-end-${task.id}`}>End Date *</Label>
                        <Input
                          id={`task-end-${task.id}`}
                          type="date"
                          value={task.end_date}
                          onChange={(e) =>
                            updateTask(task.id, 'end_date', e.target.value)
                          }
                        />
                      </div>

                      <div>
                        <Label htmlFor={`task-progress-${task.id}`}>
                          Progress (0-100) *
                        </Label>
                        <Input
                          id={`task-progress-${task.id}`}
                          type="number"
                          min="0"
                          max="100"
                          value={task.progress}
                          onChange={(e) =>
                            updateTask(
                              task.id,
                              'progress',
                              parseInt(e.target.value) || 0
                            )
                          }
                        />
                      </div>

                      <div>
                        <Label>Dependencies</Label>
                        <div className="mt-2 space-y-1 max-h-24 overflow-y-auto">
                          {tasks
                            .filter((t) => t.id !== task.id)
                            .map((depTask) => (
                              <label
                                key={depTask.id}
                                className="flex items-center gap-2 text-sm"
                              >
                                <input
                                  type="checkbox"
                                  checked={
                                    task.dependencies?.includes(depTask.id) || false
                                  }
                                  onChange={() =>
                                    toggleDependency(task.id, depTask.id)
                                  }
                                  className="rounded"
                                />
                                <span className="truncate">
                                  {depTask.name || `Task ${tasks.indexOf(depTask) + 1}`}
                                </span>
                              </label>
                            ))}
                          {tasks.filter((t) => t.id !== task.id).length === 0 && (
                            <p className="text-xs text-muted-foreground">
                              No other tasks available
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting
              ? 'Saving...'
              : editingChart
              ? 'Update Chart'
              : 'Create Chart'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
