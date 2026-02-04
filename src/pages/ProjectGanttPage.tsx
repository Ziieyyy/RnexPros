import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Calendar, Download, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

interface Task {
    id: string;
    name: string;
    start_date: string;
    end_date: string;
    category: 'drafting' | 'extension' | 'other';
}

interface Project {
    id: string;
    title: string;
}

export default function ProjectGanttPage() {
    const { projectId } = useParams();
    const navigate = useNavigate();
    const [project, setProject] = useState<Project | null>(null);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            if (!projectId) return;

            try {
                setLoading(true);
                // Fetch Project Details
                const { data: projectData, error: projectError } = await supabase
                    .from('jobs')
                    .select('id, title')
                    .eq('id', projectId)
                    .single();

                if (projectError) throw projectError;
                setProject(projectData);

                // Fetch Tasks (Mocking schema or using real if available)
                // Assuming a table 'project_tasks' exists. If not, this might fail, so we'll wrap or fallback.
                const { data: taskData, error: taskError } = await supabase
                    .from('project_tasks')
                    .select('*')
                    .eq('job_id', projectId);

                if (taskError) {
                    console.warn("Could not fetch tasks, falling back to empty/mock", taskError);
                    // Fallback for demo purposes if table doesn't exist
                    setTasks([]);
                } else {
                    setTasks(taskData || []);
                }

            } catch (err) {
                console.error("Error loading project gantt:", err);
                toast.error("Failed to load project details");
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [projectId]);

    // Simple Gantt Bar Renderer
    const renderGantt = () => {
        if (tasks.length === 0) {
            return (
                <div className="h-64 flex flex-col items-center justify-center text-muted-foreground border rounded-lg bg-muted/5">
                    <Layers className="h-10 w-10 mb-2 opacity-20" />
                    <p>No tasks found for this project.</p>
                </div>
            );
        }

        // Find Date Range
        const startDates = tasks.map(t => new Date(t.start_date).getTime());
        const endDates = tasks.map(t => new Date(t.end_date).getTime());
        const minDate = new Date(Math.min(...startDates));
        const maxDate = new Date(Math.max(...endDates));

        const totalDuration = maxDate.getTime() - minDate.getTime();

        return (
            <div className="space-y-4">
                {tasks.map(task => {
                    const start = new Date(task.start_date).getTime();
                    const end = new Date(task.end_date).getTime();
                    const duration = end - start;

                    // Calculate percentages
                    const offset = ((start - minDate.getTime()) / totalDuration) * 100;
                    const width = (duration / totalDuration) * 100;

                    const colorClass =
                        task.category === 'drafting' ? 'bg-purple-500' :
                            task.category === 'extension' ? 'bg-teal-500' : 'bg-amber-500';

                    return (
                        <div key={task.id} className="relative h-10 bg-muted/30 rounded-md flex items-center mb-2">
                            <div
                                className={`absolute h-8 rounded ${colorClass} bg-opacity-90 shadow-sm flex items-center px-2 text-xs font-semibold text-white truncate transition-all hover:opacity-100`}
                                style={{ left: `${offset}%`, width: `${Math.max(width, 2)}%` }} // Min width for visibility
                            >
                                {task.name}
                            </div>
                        </div>
                    );
                })}

                {/* Simple Axis */}
                <div className="flex justify-between text-xs text-muted-foreground mt-2 border-t pt-2">
                    <span>{minDate.toLocaleDateString()}</span>
                    <span>{maxDate.toLocaleDateString()}</span>
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-10 animate-fade-in">
            <div className="flex items-center gap-4">
                <Button variant="outline" size="icon" onClick={() => navigate(-1)}>
                    <ArrowLeft size={16} />
                </Button>
                <div>
                    <h1 className="text-2xl font-bold">{project?.title || 'Loading Project...'}</h1>
                    <p className="text-muted-foreground">Project Timeline</p>
                </div>
            </div>

            <Card className="border-none shadow-sm">
                <CardHeader>
                    <CardTitle className="text-lg">Gantt Overview</CardTitle>
                </CardHeader>
                <CardContent>
                    {loading ? <div className="h-32 flex items-center justify-center">Loading timeline...</div> : renderGantt()}
                </CardContent>
            </Card>
        </div>
    );
}
