import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar, Clock, Loader2, Edit } from "lucide-react";
import { ScheduleItem, scheduleItemUtils, ScheduleItemInput } from "@/lib/supabase-schedule-items";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/contexts/AuthContext";

interface TaskDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: ScheduleItem | null;
  jobId?: string;
  mode?: 'view' | 'create' | 'edit';
  onSuccess?: () => void;
  onEdit?: () => void; // New prop to handle edit action
}

export default function TaskDetailModal({
  isOpen,
  onClose,
  task,
  jobId,
  mode = 'view',
  onSuccess,
  onEdit
}: TaskDetailModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<ScheduleItemInput>({
    job_id: jobId || '',
    title: '',
    description: '',
    start_date: '',
    end_date: '',
    status: 'pending',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isMainContractor = user?.role === 'Main-Contractor';
  const isEditable = (mode === 'create' || mode === 'edit') && isMainContractor;

  // Initialize form data when task or mode changes
  useEffect(() => {
    if (mode === 'create') {
      setFormData({
        job_id: jobId || '',
        title: '',
        description: '',
        start_date: '',
        end_date: '',
        status: 'pending',
      });
      setErrors({});
    } else if (mode === 'edit' && task) {
      setFormData({
        job_id: task.job_id,
        title: task.title,
        description: task.description || '',
        start_date: task.start_date,
        end_date: task.end_date,
        status: task.status,
      });
      setErrors({});
    }
  }, [mode, task, jobId]);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = 'Task name is required';
    }

    if (!formData.job_id) {
      newErrors.job_id = 'Job ID is required';
    }

    if (!formData.start_date) {
      newErrors.start_date = 'Start date is required';
    }

    if (!formData.end_date) {
      newErrors.end_date = 'End date is required';
    }

    if (formData.start_date && formData.end_date) {
      const startDate = new Date(formData.start_date);
      const endDate = new Date(formData.end_date);
      if (endDate < startDate) {
        newErrors.end_date = 'End date must be after start date';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    console.log('Submit clicked, mode:', mode, 'formData:', formData);

    if (!validateForm()) {
      console.log('Validation failed, errors:', errors);
      return;
    }

    setIsSubmitting(true);

    try {
      if (mode === 'create') {
        console.log('Creating schedule item with data:', formData);
        const result = await scheduleItemUtils.createScheduleItem(formData);
        console.log('Created successfully:', result);
        toast({
          title: 'Success',
          description: 'Schedule item created successfully',
        });
      } else if (mode === 'edit' && task) {
        await scheduleItemUtils.updateScheduleItem(task.id, formData);
        toast({
          title: 'Success',
          description: 'Schedule item updated successfully',
        });
      }

      onSuccess?.();
      onClose();
    } catch (error: any) {
      console.error('Error saving schedule item:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to save schedule item',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!task || mode !== 'edit') return;

    if (!confirm('Are you sure you want to delete this schedule item?')) {
      return;
    }

    setIsSubmitting(true);

    try {
      await scheduleItemUtils.deleteScheduleItem(task.id);
      toast({
        title: 'Success',
        description: 'Schedule item deleted successfully',
      });
      onSuccess?.();
      onClose();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete schedule item',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderViewMode = () => {
    if (!task) return null;

    const statusLabel = scheduleItemUtils.getStatusLabel(task.status);
    const statusColor = scheduleItemUtils.getStatusColor(task.status);

    return (
      <>
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl font-bold">{task.title}</DialogTitle>
            {isMainContractor && (
              <Button
                variant="default"
                size="sm"
                onClick={onEdit}
                className="ml-4"
              >
                <Edit className="h-4 w-4 mr-2" />
                Edit
              </Button>
            )}
          </div>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Status Badge */}
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">Status:</span>
            <Badge className={`${statusColor} text-white border-0`}>
              {statusLabel}
            </Badge>
          </div>

          {/* Dates */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium text-muted-foreground">Start Date:</span>
              <span className="text-foreground">
                {new Date(task.start_date).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </span>
            </div>

            <div className="flex items-center gap-2 text-sm">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium text-muted-foreground">End Date:</span>
              <span className="text-foreground">
                {new Date(task.end_date).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </span>
            </div>
          </div>

          {/* Description */}
          {task.description && (
            <div className="space-y-2">
              <span className="text-sm font-medium text-muted-foreground">Description:</span>
              <p className="text-sm text-foreground bg-muted/30 p-3 rounded-md">
                {task.description}
              </p>
            </div>
          )}

          {!task.description && (
            <div className="text-sm text-muted-foreground italic">
              No description provided
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
          >
            Close
          </Button>
        </DialogFooter>
      </>
    );
  };

  const renderEditMode = () => {
    return (
      <>
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">
            {mode === 'create' ? 'Create Schedule Item' : 'Edit Schedule Item'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Task Name */}
          <div className="space-y-2">
            <Label htmlFor="title">Task Name *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="Enter task name"
              disabled={isSubmitting}
            />
            {errors.title && (
              <p className="text-sm text-destructive">{errors.title}</p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Enter task description (optional)"
              rows={3}
              disabled={isSubmitting}
            />
          </div>

          {/* Start Date */}
          <div className="space-y-2">
            <Label htmlFor="start_date">Start Date *</Label>
            <Input
              id="start_date"
              type="date"
              value={formData.start_date}
              onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
              disabled={isSubmitting}
            />
            {errors.start_date && (
              <p className="text-sm text-destructive">{errors.start_date}</p>
            )}
          </div>

          {/* End Date */}
          <div className="space-y-2">
            <Label htmlFor="end_date">End Date *</Label>
            <Input
              id="end_date"
              type="date"
              value={formData.end_date}
              onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
              disabled={isSubmitting}
            />
            {errors.end_date && (
              <p className="text-sm text-destructive">{errors.end_date}</p>
            )}
          </div>

          {/* Status */}
          <div className="space-y-2">
            <Label htmlFor="status">Status *</Label>
            <Select
              value={formData.status}
              onValueChange={(value) => setFormData({ ...formData, status: value as ScheduleItem['status'] })}
              disabled={isSubmitting}
            >
              <SelectTrigger id="status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="in-progress">In Progress</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter className="gap-2">
          {mode === 'edit' && (
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isSubmitting}
            >
              Delete
            </Button>
          )}
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            onClick={() => {
              console.log('Create button clicked!');
              handleSubmit();
            }}
            disabled={isSubmitting}
            type="button"
          >
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {mode === 'create' ? 'Create' : 'Save'}
          </Button>
        </DialogFooter>
      </>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        {isEditable ? renderEditMode() : renderViewMode()}
      </DialogContent>
    </Dialog>
  );
}
