import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
    ArrowLeft,
    BarChart3,
    Download,
    GitBranch,
    AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { supabase } from "@/lib/supabase";
import { scheduleItemUtils, ScheduleItem } from "@/lib/supabase-schedule-items";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// ──────────────────────────────────────────────
// XML Helpers
// ──────────────────────────────────────────────

function escapeXml(str: string): string {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

function generateProjectXml(
    projectTitle: string,
    items: ScheduleItem[]
): string {
    const now = new Date().toISOString().replace("Z", "");

    let xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`;
    xml += `<Project xmlns="http://schemas.microsoft.com/project">\n`;
    xml += `  <Name>${escapeXml(projectTitle)}</Name>\n`;
    xml += `  <CreationDate>${now}</CreationDate>\n`;
    xml += `  <LastSaved>${now}</LastSaved>\n`;
    xml += `  <ScheduleFromStart>1</ScheduleFromStart>\n`;
    xml += `  <CalendarUID>1</CalendarUID>\n`;

    xml += `  <Calendars>\n`;
    xml += `    <Calendar>\n`;
    xml += `      <UID>1</UID>\n`;
    xml += `      <Name>Standard</Name>\n`;
    xml += `      <IsBaseCalendar>1</IsBaseCalendar>\n`;
    xml += `    </Calendar>\n`;
    xml += `  </Calendars>\n`;

    xml += `  <Tasks>\n`;

    // Summary task
    xml += `    <Task>\n`;
    xml += `      <UID>0</UID>\n`;
    xml += `      <ID>0</ID>\n`;
    xml += `      <Name>${escapeXml(projectTitle)}</Name>\n`;
    xml += `      <Type>1</Type>\n`;
    xml += `      <IsNull>0</IsNull>\n`;
    xml += `      <OutlineLevel>0</OutlineLevel>\n`;
    xml += `      <Summary>1</Summary>\n`;
    xml += `    </Task>\n`;

    items.forEach((item, index) => {
        const uid = index + 1;
        const startDate = new Date(item.start_date).toISOString().replace("Z", "");
        const endDate = new Date(item.end_date).toISOString().replace("Z", "");
        let percentComplete = 0;
        if (item.status === "completed") percentComplete = 100;
        else if (item.status === "in-progress") percentComplete = 50;

        xml += `    <Task>\n`;
        xml += `      <UID>${uid}</UID>\n`;
        xml += `      <ID>${uid}</ID>\n`;
        xml += `      <Name>${escapeXml(item.title)}</Name>\n`;
        xml += `      <Start>${startDate}</Start>\n`;
        xml += `      <Finish>${endDate}</Finish>\n`;
        xml += `      <PercentComplete>${percentComplete}</PercentComplete>\n`;
        xml += `      <OutlineLevel>1</OutlineLevel>\n`;
        xml += `      <Summary>0</Summary>\n`;
        if (item.description) {
            xml += `      <Notes>${escapeXml(item.description)}</Notes>\n`;
        }
        xml += `    </Task>\n`;
    });

    xml += `  </Tasks>\n`;
    xml += `</Project>\n`;

    return xml;
}

function downloadXml(projectTitle: string, items: ScheduleItem[]) {
    const xml = generateProjectXml(projectTitle, items);
    const blob = new Blob([xml], { type: "application/xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${projectTitle.replace(/[^a-zA-Z0-9]/g, "_")}_schedule.xml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Downloaded XML for "${projectTitle}"`);
}

// ──────────────────────────────────────────────
// Page Component
// ──────────────────────────────────────────────

interface JobInfo {
    id: string;
    title: string;
    status: string;
    start_date: string | null;
    end_date: string | null;
}

export default function ProjectScheduleGanttPage() {
    const { projectId } = useParams();
    const navigate = useNavigate();

    const [job, setJob] = useState<JobInfo | null>(null);
    const [items, setItems] = useState<ScheduleItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchData = async () => {
            if (!projectId) {
                toast.error("Project ID is required.");
                navigate("/gantt", { replace: true });
                return;
            }

            try {
                setLoading(true);
                setError(null);

                // Fetch job info
                const { data: jobData, error: jobError } = await supabase
                    .from("jobs")
                    .select("id, title, status, start_date, end_date")
                    .eq("id", projectId)
                    .single();

                if (jobError) throw new Error(jobError.message);
                setJob(jobData);

                // Fetch schedule items
                const scheduleItems =
                    await scheduleItemUtils.fetchScheduleItemsForJob(projectId);
                setItems(scheduleItems);
            } catch (err: any) {
                console.error("Error loading project gantt:", err);
                setError(err.message || "Failed to load project details");
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [projectId, navigate]);

    // ── Status helpers ──

    const getStatusColor = (status: ScheduleItem["status"]) => {
        switch (status) {
            case "completed":
                return "bg-green-500";
            case "in-progress":
                return "bg-blue-500";
            case "pending":
                return "bg-amber-500";
            default:
                return "bg-gray-400";
        }
    };

    const getStatusLabel = (status: ScheduleItem["status"]) => {
        switch (status) {
            case "completed":
                return "Completed";
            case "in-progress":
                return "In Progress";
            case "pending":
                return "Pending";
            default:
                return status;
        }
    };

    // ── Render Gantt ──

    const renderGantt = () => {
        if (items.length === 0) {
            return (
                <div className="h-64 flex flex-col items-center justify-center text-muted-foreground bg-muted/10 rounded-lg border border-dashed">
                    <GitBranch className="h-10 w-10 mb-3 opacity-20" />
                    <p className="font-semibold text-foreground">
                        No schedule items for this project
                    </p>
                    <p className="text-sm mt-1">
                        Add schedule items from the Schedules page to see them here.
                    </p>
                </div>
            );
        }

        // Calculate date range
        const startDates = items.map((t) => new Date(t.start_date).getTime());
        const endDates = items.map((t) => new Date(t.end_date).getTime());
        const minDate = new Date(Math.min(...startDates));
        const maxDate = new Date(Math.max(...endDates));
        const totalDuration = maxDate.getTime() - minDate.getTime() || 1;

        // Month labels
        const months: { label: string; offset: number; width: number }[] = [];
        const tempDate = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
        while (tempDate <= maxDate) {
            const monthStart = Math.max(tempDate.getTime(), minDate.getTime());
            const nextMonth = new Date(
                tempDate.getFullYear(),
                tempDate.getMonth() + 1,
                1
            );
            const monthEnd = Math.min(nextMonth.getTime() - 1, maxDate.getTime());

            const offset =
                ((monthStart - minDate.getTime()) / totalDuration) * 100;
            const width = ((monthEnd - monthStart) / totalDuration) * 100;

            months.push({
                label: tempDate.toLocaleString("default", {
                    month: "short",
                    year: "numeric",
                }),
                offset,
                width,
            });

            tempDate.setMonth(tempDate.getMonth() + 1);
        }

        return (
            <div className="space-y-0 border rounded-lg overflow-hidden bg-card">
                {/* Timeline Header */}
                <div className="relative h-10 bg-muted/40 border-b flex">
                    <div className="w-[250px] min-w-[250px] px-4 flex items-center text-xs font-semibold text-muted-foreground border-r bg-muted/20">
                        Task Name
                    </div>
                    <div className="flex-1 relative">
                        {months.map((m, i) => (
                            <div
                                key={i}
                                className="absolute top-0 h-full flex items-center justify-center text-[11px] font-semibold text-muted-foreground border-r border-dashed border-border/40"
                                style={{
                                    left: `${m.offset}%`,
                                    width: `${Math.max(m.width, 0.5)}%`,
                                }}
                            >
                                <span className="truncate px-1">{m.label}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Task Rows */}
                {items.map((item, index) => {
                    const start = new Date(item.start_date).getTime();
                    const end = new Date(item.end_date).getTime();
                    const offset =
                        ((start - minDate.getTime()) / totalDuration) * 100;
                    const width = ((end - start) / totalDuration) * 100;

                    return (
                        <div
                            key={item.id}
                            className={cn(
                                "relative flex h-14 hover:bg-muted/10 transition-colors",
                                index < items.length - 1 && "border-b"
                            )}
                        >
                            {/* Task name column */}
                            <div className="w-[250px] min-w-[250px] px-4 flex items-center gap-2.5 border-r bg-card">
                                <div
                                    className={cn(
                                        "w-2.5 h-2.5 rounded-full flex-shrink-0",
                                        getStatusColor(item.status)
                                    )}
                                />
                                <div className="min-w-0 flex-1">
                                    <p
                                        className="text-sm font-medium truncate"
                                        title={item.title}
                                    >
                                        {item.title}
                                    </p>
                                    <p className="text-[10px] text-muted-foreground">
                                        {getStatusLabel(item.status)}
                                    </p>
                                </div>
                            </div>

                            {/* Bar area */}
                            <div className="flex-1 relative flex items-center">
                                {/* Grid lines */}
                                {months.map((m, i) => (
                                    <div
                                        key={i}
                                        className="absolute top-0 h-full border-r border-dashed border-border/15"
                                        style={{ left: `${m.offset + m.width}%` }}
                                    />
                                ))}

                                {/* Task bar */}
                                <TooltipProvider>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <div
                                                className={cn(
                                                    "absolute h-8 rounded-md shadow-sm flex items-center px-3 text-xs font-semibold text-white cursor-pointer transition-all hover:brightness-110 hover:shadow-md",
                                                    getStatusColor(item.status)
                                                )}
                                                style={{
                                                    left: `${offset}%`,
                                                    width: `${Math.max(width, 2)}%`,
                                                }}
                                            >
                                                <span className="truncate">{item.title}</span>
                                            </div>
                                        </TooltipTrigger>
                                        <TooltipContent side="top" className="text-xs max-w-[280px]">
                                            <p className="font-bold text-sm">{item.title}</p>
                                            <div className="mt-1 space-y-0.5">
                                                <p>
                                                    <span className="text-muted-foreground">Status:</span>{" "}
                                                    {getStatusLabel(item.status)}
                                                </p>
                                                <p>
                                                    <span className="text-muted-foreground">Start:</span>{" "}
                                                    {new Date(item.start_date).toLocaleDateString(
                                                        "en-US",
                                                        {
                                                            year: "numeric",
                                                            month: "long",
                                                            day: "numeric",
                                                        }
                                                    )}
                                                </p>
                                                <p>
                                                    <span className="text-muted-foreground">End:</span>{" "}
                                                    {new Date(item.end_date).toLocaleDateString("en-US", {
                                                        year: "numeric",
                                                        month: "long",
                                                        day: "numeric",
                                                    })}
                                                </p>
                                                {item.description && (
                                                    <p className="mt-1 text-muted-foreground border-t pt-1">
                                                        {item.description}
                                                    </p>
                                                )}
                                            </div>
                                        </TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>
                            </div>
                        </div>
                    );
                })}

                {/* Legend */}
                <div className="flex gap-5 text-xs text-muted-foreground px-4 py-3 bg-muted/10 border-t">
                    <div className="flex items-center gap-1.5">
                        <div className="w-3 h-3 rounded bg-amber-500" />
                        <span>Pending</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <div className="w-3 h-3 rounded bg-blue-500" />
                        <span>In Progress</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <div className="w-3 h-3 rounded bg-green-500" />
                        <span>Completed</span>
                    </div>
                </div>
            </div>
        );
    };

    // ── Summary stats ──

    const totalTasks = items.length;
    const completedTasks = items.filter((i) => i.status === "completed").length;
    const inProgressTasks = items.filter(
        (i) => i.status === "in-progress"
    ).length;
    const pendingTasks = items.filter((i) => i.status === "pending").length;

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-10 animate-fade-in">
            {/* Header */}
            <div className="flex items-center gap-4">
                <Button variant="outline" size="icon" onClick={() => navigate("/gantt")}>
                    <ArrowLeft size={16} />
                </Button>
                <div className="flex-1 min-w-0">
                    <h1 className="text-2xl font-bold truncate">
                        {loading ? "Loading..." : job?.title || "Project Schedule"}
                    </h1>
                    <p className="text-muted-foreground text-sm">
                        Project Schedule — Gantt Chart View
                    </p>
                </div>

                {!loading && items.length > 0 && (
                    <Button
                        variant="outline"
                        onClick={() => downloadXml(job?.title || "Project", items)}
                    >
                        <Download size={16} className="mr-2" />
                        Download XML
                    </Button>
                )}
            </div>

            {/* Error */}
            {error && (
                <div className="border border-destructive/30 bg-destructive/10 text-destructive rounded-lg p-4 flex items-center justify-between">
                    <div className="flex items-start gap-3">
                        <AlertCircle size={20} className="flex-shrink-0 mt-0.5" />
                        <div>
                            <p className="font-medium">Error Loading Schedule</p>
                            <p className="text-sm mt-1">{error}</p>
                        </div>
                    </div>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => window.location.reload()}
                    >
                        Retry
                    </Button>
                </div>
            )}

            {/* Stats Cards */}
            {!loading && items.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Card className="border-none shadow-sm">
                        <CardContent className="pt-5 pb-4 px-5">
                            <p className="text-sm text-muted-foreground font-medium">
                                Total Tasks
                            </p>
                            <p className="text-2xl font-bold mt-1">{totalTasks}</p>
                        </CardContent>
                    </Card>
                    <Card className="border-none shadow-sm">
                        <CardContent className="pt-5 pb-4 px-5">
                            <p className="text-sm text-muted-foreground font-medium">
                                Completed
                            </p>
                            <p className="text-2xl font-bold mt-1 text-green-600">
                                {completedTasks}
                            </p>
                        </CardContent>
                    </Card>
                    <Card className="border-none shadow-sm">
                        <CardContent className="pt-5 pb-4 px-5">
                            <p className="text-sm text-muted-foreground font-medium">
                                In Progress
                            </p>
                            <p className="text-2xl font-bold mt-1 text-blue-600">
                                {inProgressTasks}
                            </p>
                        </CardContent>
                    </Card>
                    <Card className="border-none shadow-sm">
                        <CardContent className="pt-5 pb-4 px-5">
                            <p className="text-sm text-muted-foreground font-medium">
                                Pending
                            </p>
                            <p className="text-2xl font-bold mt-1 text-amber-600">
                                {pendingTasks}
                            </p>
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* Project Details */}
            {!loading && job && (
                <Card className="border-none shadow-sm">
                    <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-lg flex items-center gap-2">
                                <BarChart3 className="h-5 w-5 text-primary" />
                                Gantt Chart Timeline
                            </CardTitle>
                            <div className="flex items-center gap-2 text-sm">
                                {job.start_date && (
                                    <Badge variant="outline" className="font-normal">
                                        {new Date(job.start_date).toLocaleDateString("en-US", {
                                            month: "short",
                                            day: "numeric",
                                            year: "numeric",
                                        })}{" "}
                                        —{" "}
                                        {job.end_date
                                            ? new Date(job.end_date).toLocaleDateString("en-US", {
                                                month: "short",
                                                day: "numeric",
                                                year: "numeric",
                                            })
                                            : "Ongoing"}
                                    </Badge>
                                )}
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {renderGantt()}
                    </CardContent>
                </Card>
            )}

            {/* Loading */}
            {loading && (
                <Card className="border-none shadow-sm">
                    <CardContent className="py-16">
                        <div className="flex flex-col items-center justify-center text-muted-foreground">
                            <div className="animate-pulse flex items-center gap-2">
                                <BarChart3 className="h-6 w-6 animate-spin" />
                                <span className="text-lg font-medium">
                                    Loading project schedule...
                                </span>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
