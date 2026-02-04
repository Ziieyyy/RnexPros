import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Users,
  Plus,
  Save,
  X,
  Eye,
  Edit,
  Trash2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { AppModal } from "@/components/shared/AppModal";
import { supabaseUtils } from "@/lib/supabase-utils";
import { useAuth } from "@/contexts/AuthContext";

interface Schedule {
  id: string;
  name: string;
  status: string;
  created_at: string;
}

export default function SchedulePage() {
  const navigate = useNavigate();
  const { jobId } = useParams();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [currentSchedule, setCurrentSchedule] = useState<Schedule | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedScheduleId, setSelectedScheduleId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    status: "active",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchSchedules();
  }, []);

  const fetchSchedules = async () => {
    try {
      const data = await supabaseUtils.fetchSchedules();
      setSchedules(data);
    } catch (error) {
      console.error("Error fetching schedules:", error);
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = "Name is required";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    try {
      const scheduleData = {
        ...formData,
      };

      if (currentSchedule) {
        // In a real implementation, we'd have an update function for schedules
        // For now, we'll just show a message
        console.log("Update schedule:", scheduleData);
      } else {
        // In a real implementation, we'd have a create function for schedules
        console.log("Create schedule:", scheduleData);
      }

      fetchSchedules();
      resetForm();
      setShowForm(false);
    } catch (error) {
      console.error("Error saving schedule:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (schedule: Schedule) => {
    setCurrentSchedule(schedule);
    setFormData({
      name: schedule.name,
      status: schedule.status,
    });
    setShowForm(true);
  };

  const handleDelete = (scheduleId: string) => {
    setSelectedScheduleId(scheduleId);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!selectedScheduleId) return;

    try {
      // In a real implementation, you'd have a delete function
      setSchedules(schedules.filter(schedule => schedule.id !== selectedScheduleId));
    } catch (error) {
      console.error("Error deleting schedule:", error);
    } finally {
      setShowDeleteModal(false);
      setSelectedScheduleId(null);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      status: "active",
    });
    setCurrentSchedule(null);
    setErrors({});
  };

  const canCreate = user?.role === 'Main-Contractor';
  const canView = user?.role === 'Main-Contractor' || user?.role === 'Project Coordinator' || 
                  user?.role === 'Sub-Contractor' || user?.role === 'Client';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)} // Go back to previous page
          >
            <ArrowLeft size={20} />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Schedules</h1>
            <p className="text-muted-foreground">
              Manage project schedules and timelines
            </p>
          </div>
        </div>
        {canCreate && (
          <Button onClick={() => setShowForm(true)}>
            <Plus size={16} className="mr-2" />
            New Schedule
          </Button>
        )}
      </div>

      {/* Schedules List */}
      <div className="grid grid-cols-1 gap-4">
        {schedules.map((schedule) => (
          <Card key={schedule.id}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <Calendar size={18} className="text-accent" />
                    <h3 className="text-lg font-semibold">{schedule.name}</h3>
                  </div>
                </div>
                <Badge
                  variant={
                    schedule.status === "active"
                      ? "default"
                      : schedule.status === "completed"
                      ? "approved"
                      : "secondary"
                  }
                >
                  {schedule.status.charAt(0).toUpperCase() + schedule.status.slice(1)}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Status</Label>
                  <p className="mt-1 capitalize">{schedule.status}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Created</Label>
                  <p className="mt-1">
                    {new Date(schedule.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                {canCreate && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEdit(schedule)}
                    >
                      <Edit size={14} className="mr-1" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDelete(schedule.id)}
                    >
                      <Trash2 size={14} className="mr-1" />
                      Delete
                    </Button>
                  </>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    // In a real implementation, this would navigate to the schedule view
                    console.log("Viewing schedule:", schedule.id);
                  }}
                >
                  <Eye size={14} className="mr-1" />
                  View Details
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}

        {schedules.length === 0 && (
          <div className="text-center py-12">
            <Calendar size={48} className="mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No Schedules</h3>
            <p className="text-muted-foreground mb-4">
              {canCreate 
                ? "Create your first schedule." 
                : "No schedules have been created yet."}
            </p>
            {canCreate && (
              <Button onClick={() => setShowForm(true)}>
                <Plus size={16} className="mr-2" />
                Create Schedule
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Form Modal */}
      {showForm && (
        <Card className="fixed inset-0 max-w-2xl mx-auto my-8 z-50 shadow-xl">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>
                {currentSchedule ? "Edit Schedule" : "Create Schedule"}
              </CardTitle>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                }}
              >
                <X size={20} />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>
                  Schedule Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter schedule name"
                />
                {errors.name && (
                  <p className="text-sm text-destructive">{errors.name}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="on-hold">On Hold</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex gap-2 pt-4">
                <Button type="submit" loading={loading}>
                  <Save size={16} className="mr-2" />
                  {currentSchedule ? "Update" : "Create"} Schedule
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowForm(false);
                    resetForm();
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Delete Confirmation Modal */}
      <AppModal
        open={showDeleteModal}
        onOpenChange={setShowDeleteModal}
        type="warning"
        title="Delete Schedule?"
        description="Are you sure you want to delete this schedule? This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={confirmDelete}
      />
    </div>
  );
}