import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Layers, AlertCircle, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ganttChartUtils, type GanttChart, type GanttChartTask } from "@/lib/supabase-gantt-charts";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import GanttChartModal from "@/components/gantt/GanttChartModal";

interface Job {
    id: string;
    title: string;
    status: string;
}

export default function ProjectGanttPage() {
    const { projectId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [job, setJob] = useState<Job | null>(null);
    const [ganttChart, setGanttChart] = useState<GanttChart | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [jobs, setJobs] = useState<Array<{ id: string; title: string }>>([]);

    const isMainContractor = user?.role === 'Main-Contractor';

    useEffect(() => {
        const fetchData = async () => {
            if (!projectId) {
                toast.error("Project ID is required. Please select a project.");
                navigate('/gantt', { replace: true });
                return;
            }

            try {
                setLoading(true);
                setError(null);

                // Fetch Job Details
                const { data: jobData, error: jobError } = await supabase
                    .from('jobs')
                    .select('id, title, status')
                    .eq('id', projectId)
                    .single();

                if (jobError) throw new Error(jobError.message || 'Failed to fetch job details');
                setJob(jobData);

                // Fetch Gantt Chart for this job
                const ganttCharts = await ganttChartUtils.fetchGanttChartsForJob(projectId);
                
                if (ganttCharts.length > 0) {
                    // Use the most recent Gantt chart
                    setGanttChart(ganttCharts[0]);
                } else {
                    setGanttChart(null);
                }

                // Fetch all jobs for modal (if Main-Contractor)
                if (user?.role === 'Main-Contractor') {
                    const { data: jobsData } = await supabase
                        .from('jobs')
                        .select('id, title')
                        .order('title');
                    setJobs(jobsData || []);
                }

            } catch (err: any) {
                console.error("Error loading project gantt:", err);
                setError(err.message || "Failed to load project details");
                toast.error("Failed to load project details");
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [projectId, user?.role, navigate]);

    const handleRetry = () => {
        setError(null);
        setLoading(true);
        // Re-trigger the useEffect by forcing a re-render
        window.location.reload();
    };

    const handleModalSuccess = () => {
        // Refresh the gantt chart data
        if (projectId) {
            ganttChartUtils.fetchGanttChartsForJob(projectId)
                .then((ganttCharts) => {
                    if (ganttCharts.length > 0) {
                        setGanttChart(ganttCharts[0]);
                    }
                })
                .catch((err) => {
                    console.error('Error refreshing gantt chart:', err);
                });
        }
    };

    // Render Gantt Chart with task bars and dependencies
    const renderGantt = () => {
        if (!ganttChart || !ganttChart.data.tasks || ganttChart.data.tasks.length === 0) {
            return (
                <div className="h-64 flex flex-col items-center justify-center text-muted-foreground border rounded-lg bg-muted/5">
                    <Layers className="h-10 w-10 mb-2 opacity-20" />
                    <p>No tasks found for this project.</p>
                    <p className="text-sm mt-1">Create tasks to visualize the project timeline.</p>
                </div>
            );
        }

        const tasks = ganttChart.data.tasks;

        // Find Date Range
        const startDates = tasks.map(t => new Date(t.start_date).getTime());
        const endDates = tasks.map(t => new Date(t.end_date).getTime());
        const minDate = new Date(Math.min(...startDates));
        const maxDate = new Date(Math.max(...endDates));

        const totalDuration = maxDate.getTime() - minDate.getTime();

        // Helper to calculate task position
        const getTaskPosition = (task: GanttChartTask) => {
            const start = new Date(task.start_date).getTime();
            const end = new Date(task.end_date).getTime();
            const duration = end - start;

            const offset = ((start - minDate.getTime()) / totalDuration) * 100;
            const width = (duration / totalDuration) * 100;

            return { offset, width };
        };

        // Helper to get task center position for dependency lines
        const getTaskCenter = (taskId: string) => {
            const task = tasks.find(t => t.id === taskId);
            if (!task) return null;

            const { offset, width } = getTaskPosition(task);
            return offset + width / 2;
        };

        return (
            <div className="space-y-6">
                {/* Task Bars */}
                <div className="space-y-4 relative">
                    {tasks.map((task, index) => {
                        const { offset, width } = getTaskPosition(task);
                        
                        // Color based on progress
                        const progressColor = 
                            task.progress >= 100 ? 'bg-green-500' :
                            task.progress >= 50 ? 'bg-blue-500' :
                            task.progress > 0 ? 'bg-yellow-500' : 'bg-gray-400';

                        return (
                            <div key={task.id} className="relative">
                                {/* Task Name Label */}
                                <div className="text-sm font-medium mb-1 truncate" title={task.name}>
                                    {task.name}
                                </div>
                                
                                {/* Task Bar Container */}
                                <div className="relative h-12 bg-muted/30 rounded-md flex items-center">
                                    {/* Task Bar */}
                                    <div
                                        className={`absolute h-10 rounded ${progressColor} shadow-sm flex items-center justify-between px-3 text-xs font-semibold text-white transition-all hover:opacity-90 cursor-pointer`}
                                        style={{ 
                                            left: `${offset}%`, 
                                            width: `${Math.max(width, 3)}%` 
                                        }}
                                        title={`${task.name}\nStart: ${new Date(task.start_date).toLocaleDateString()}\nEnd: ${new Date(task.end_date).toLocaleDateString()}\nProgress: ${task.progress}%`}
                                    >
                                        <span className="truncate flex-1">{task.name}</span>
                                        <span className="ml-2 text-xs">{task.progress}%</span>
                                    </div>
                                    
                                    {/* Progress Bar Inside */}
                                    {task.progress > 0 && task.progress < 100 && (
                                        <div
                                            className="absolute h-10 rounded-l bg-white/20"
                                            style={{ 
                                                left: `${offset}%`, 
                                                width: `${Math.max((width * task.progress) / 100, 1)}%` 
                                            }}
                                        />
                                    )}
                                </div>
                                
                                {/* Task Details Below Bar */}
                                <div className="text-xs text-muted-foreground mt-1 flex justify-between">
                                    <span>{new Date(task.start_date).toLocaleDateString()}</span>
                                    <span>{new Date(task.end_date).toLocaleDateString()}</span>
                                </div>

                                {/* Dependency Lines */}
                                {task.dependencies && task.dependencies.length > 0 && (
                                    <svg className="absolute top-0 left-0 w-full h-full pointer-events-none" style={{ zIndex: 1 }}>
                                        {task.dependencies.map((depId) => {
                                            const depIndex = tasks.findIndex(t => t.id === depId);
                                            if (depIndex === -1 || depIndex >= index) return null;

                                            const depCenter = getTaskCenter(depId);
                                            const currentCenter = offset + width / 2;

                                            if (depCenter === null) return null;

                                            // Calculate vertical distance between tasks
                                            const verticalGap = (index - depIndex) * 80; // Approximate height per task row

                                            return (
                                                <g key={depId}>
                                                    {/* Dependency line */}
                                                    <line
                                                        x1={`${depCenter}%`}
                                                        y1={-verticalGap}
                                                        x2={`${currentCenter}%`}
                                                        y2="0"
                                                        stroke="#94a3b8"
                                                        strokeWidth="2"
                                                        strokeDasharray="4 2"
                                                        markerEnd="url(#arrowhead)"
                                                    />
                                                    {/* Arrow marker */}
                                                    <defs>
                                                        <marker
                                                            id="arrowhead"
                                                            markerWidth="10"
                                                            markerHeight="10"
                                                            refX="5"
                                                            refY="3"
                                                            orient="auto"
                                                        >
                                                            <polygon points="0 0, 10 3, 0 6" fill="#94a3b8" />
                                                        </marker>
                                                    </defs>
                                                </g>
                                            );
                                        })}
                                    </svg>
                                )}
                            </div>
                        );
                    })}
                </div>

                {/* Timeline Axis */}
                <div className="flex justify-between text-xs text-muted-foreground border-t pt-3">
                    <span className="font-medium">{minDate.toLocaleDateString()}</span>
                    <span className="font-medium">{maxDate.toLocaleDateString()}</span>
                </div>

                {/* Legend */}
                <div className="flex gap-4 text-xs text-muted-foreground border-t pt-3">
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-gray-400 rounded"></div>
                        <span>Not Started (0%)</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-yellow-500 rounded"></div>
                        <span>In Progress (1-49%)</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-blue-500 rounded"></div>
                        <span>In Progress (50-99%)</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-green-500 rounded"></div>
                        <span>Completed (100%)</span>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-10 animate-fade-in">
            {/* Header */}
            <div className="flex items-center gap-4">
                <Button variant="outline" size="icon" onClick={() => navigate(-1)}>
                    <ArrowLeft size={16} />
                </Button>
                <div className="flex-1">
                    <h1 className="text-2xl font-bold">{job?.title || 'Loading Project...'}</h1>
                    <p className="text-muted-foreground">Project Timeline</p>
                </div>
                {isMainContractor && ganttChart && (
                    <Button variant="outline" onClick={() => setIsModalOpen(true)}>
                        <Edit size={16} className="mr-2" />
                        Edit Chart
                    </Button>
                )}
            </div>

            {/* Error Banner */}
            {error && (
                <div className="border border-destructive/30 bg-destructive/10 text-destructive rounded-lg p-4 flex items-center justify-between">
                    <div className="flex items-start gap-3">
                        <AlertCircle size={20} className="flex-shrink-0 mt-0.5" />
                        <div>
                            <p className="font-medium">Error Loading Gantt Chart</p>
                            <p className="text-sm mt-1">{error}</p>
                        </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={handleRetry}>
                        Retry
                    </Button>
                </div>
            )}

            {/* Gantt Chart Card */}
            <Card className="border-none shadow-sm">
                <CardHeader>
                    <CardTitle className="text-lg">Gantt Chart Timeline</CardTitle>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="h-32 flex items-center justify-center text-muted-foreground">
                            <div className="animate-pulse">Loading timeline...</div>
                        </div>
                    ) : (
                        renderGantt()
                    )}
                </CardContent>
            </Card>

            {/* Edit Gantt Chart Modal */}
            {isMainContractor && ganttChart && (
                <GanttChartModal
                    isOpen={isModalOpen}
                    onClose={() => setIsModalOpen(false)}
                    onSuccess={handleModalSuccess}
                    jobs={jobs}
                    editingChart={ganttChart}
                />
            )}
        </div>
    );
}
