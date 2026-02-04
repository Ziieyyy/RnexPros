import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  BarChart3,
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
import { Badge } from "@/components/ui/badge";
import { AppModal } from "@/components/shared/AppModal";
import { supabaseUtils } from "@/lib/supabase-utils";
import { useAuth } from "@/contexts/AuthContext";

interface GanttChart {
  id: string;
  job_id: string;
  name: string;
  data: Record<string, any>;
  created_by: string;
  created_at: string;
  updated_at: string;
  job?: {
    title: string;
    client: string;
  };
  created_by_user?: {
    name: string;
  };
}

export default function GanttChartPage() {
  const navigate = useNavigate();
  const { jobId } = useParams();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [charts, setCharts] = useState<GanttChart[]>([]);
  const [currentChart, setCurrentChart] = useState<GanttChart | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedChartId, setSelectedChartId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    job_id: jobId || "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchGanttCharts();
  }, [jobId]);

  const fetchGanttCharts = async () => {
    try {
      const data = await supabaseUtils.fetchGanttCharts(jobId);
      setCharts(data);
    } catch (error) {
      console.error("Error fetching gantt charts:", error);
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
      const chartData = {
        ...formData,
        data: {}, // Empty initial data - in a real implementation, this would contain the actual chart data
        created_by: user?.id,
        job_id: jobId || formData.job_id,
      };

      if (currentChart) {
        await supabaseUtils.updateGanttChart(currentChart.id, chartData);
      } else {
        await supabaseUtils.createGanttChart(chartData);
      }

      fetchGanttCharts();
      resetForm();
      setShowForm(false);
    } catch (error) {
      console.error("Error saving gantt chart:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (chart: GanttChart) => {
    setCurrentChart(chart);
    setFormData({
      name: chart.name,
      job_id: chart.job_id,
    });
    setShowForm(true);
  };

  const handleDelete = (chartId: string) => {
    setSelectedChartId(chartId);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!selectedChartId) return;

    try {
      // In a real implementation, you'd have a delete function in supabaseUtils
      // For now, we'll just remove it from the local state
      // await supabase.rpc('delete_gantt_chart', { chart_id: selectedChartId });
      setCharts(charts.filter(chart => chart.id !== selectedChartId));
    } catch (error) {
      console.error("Error deleting gantt chart:", error);
    } finally {
      setShowDeleteModal(false);
      setSelectedChartId(null);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      job_id: jobId || "",
    });
    setCurrentChart(null);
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
            onClick={() => navigate(`/jobs/${jobId}/logs`)}
          >
            <ArrowLeft size={20} />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Gantt Charts</h1>
            <p className="text-muted-foreground">
              Visualize project timelines and task dependencies
            </p>
          </div>
        </div>
        {canCreate && (
          <Button onClick={() => setShowForm(true)}>
            <Plus size={16} className="mr-2" />
            New Chart
          </Button>
        )}
      </div>

      {/* Charts List */}
      <div className="grid grid-cols-1 gap-4">
        {charts.map((chart) => (
          <Card key={chart.id}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <BarChart3 size={18} className="text-accent" />
                    <h3 className="text-lg font-semibold">{chart.name}</h3>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {chart.job?.title || 'Job details loading...'} • Created by {chart.created_by_user?.name || 'Unknown'}
                  </p>
                </div>
                <Badge variant="outline">
                  {new Date(chart.created_at).toLocaleDateString()}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <Label className="text-sm font-medium text-muted-foreground">Description</Label>
                <p className="mt-1 text-sm">Gantt chart for project timeline visualization</p>
              </div>
              
              <div className="h-64 bg-muted rounded-lg flex items-center justify-center border border-dashed">
                <div className="text-center">
                  <BarChart3 size={48} className="mx-auto text-muted-foreground mb-2" />
                  <p className="text-muted-foreground">Gantt chart visualization would appear here</p>
                  <p className="text-xs text-muted-foreground mt-1">Task dependencies and timeline</p>
                </div>
              </div>
              
              <div className="flex items-center gap-2 mt-4">
                {canCreate && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEdit(chart)}
                    >
                      <Edit size={14} className="mr-1" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDelete(chart.id)}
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
                    // In a real implementation, this would navigate to the chart view
                    console.log("Viewing chart:", chart.id);
                  }}
                >
                  <Eye size={14} className="mr-1" />
                  View Chart
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}

        {charts.length === 0 && (
          <div className="text-center py-12">
            <BarChart3 size={48} className="mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No Gantt Charts</h3>
            <p className="text-muted-foreground mb-4">
              {canCreate 
                ? "Create your first Gantt chart for this job." 
                : "No Gantt charts have been created for this job yet."}
            </p>
            {canCreate && (
              <Button onClick={() => setShowForm(true)}>
                <Plus size={16} className="mr-2" />
                Create Gantt Chart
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
                {currentChart ? "Edit Gantt Chart" : "Create Gantt Chart"}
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
                  Chart Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter chart name"
                />
                {errors.name && (
                  <p className="text-sm text-destructive">{errors.name}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>Job</Label>
                <Input
                  value={jobId || formData.job_id}
                  disabled
                  placeholder="Job ID"
                />
              </div>

              <div className="flex gap-2 pt-4">
                <Button type="submit" loading={loading}>
                  <Save size={16} className="mr-2" />
                  {currentChart ? "Update" : "Create"} Gantt Chart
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
        title="Delete Gantt Chart?"
        description="Are you sure you want to delete this Gantt chart? This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={confirmDelete}
      />
    </div>
  );
}