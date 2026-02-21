import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { LoadingStates } from "@/components/shared/LoadingStates";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, MapPin, Calendar, Layout, FileText, BarChart3, Receipt, ClipboardList, User, Plus, Edit, Clock, Save, X } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { EmptyState } from "@/components/shared/EmptyState";

interface Job {
    id: string;
    title: string;
    client: string;
    location: string;
    status: string;
    start_date: string;
    end_date: string;
    progress: number;
    created_at: string;
}

interface DailyLog {
    id: string;
    date: string;
    summary: string;
    log_type: string;
    status: string;
    user_id: string;
    users?: {
        name: string;
    };
}

interface VariationOrder {
    id: string;
    title: string;
    description: string;
    amount: number;
    status: string;
    created_at: string;
    requested_by: string;
    users?: {
        name: string;
    };
}

export default function JobDetailPage() {
    const { jobId } = useParams<{ jobId: string }>();
    const navigate = useNavigate();
    const { user, authReady } = useAuth();
    const { toast } = useToast();

    const [job, setJob] = useState<Job | null>(null);
    const [dailyLogs, setDailyLogs] = useState<DailyLog[]>([]);
    const [variationOrders, setVariationOrders] = useState<VariationOrder[]>([]);
    const [loading, setLoading] = useState(true);
    const [logsLoading, setLogsLoading] = useState(true);
    const [vosLoading, setVosLoading] = useState(true);
    const [isEditingStatus, setIsEditingStatus] = useState(false);
    const [editedStatus, setEditedStatus] = useState('');
    const [editedProgress, setEditedProgress] = useState(0);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (!authReady) return;

        // Handle missing jobId - redirect to job list with message
        if (!jobId) {
            toast({
                title: "Job Required",
                description: "Please select a job to view details.",
                variant: "destructive",
            });
            navigate('/jobs', { replace: true });
            return;
        }

        const fetchJob = async () => {
            setLoading(true);
            try {
                const { data, error } = await supabase
                    .from('jobs')
                    .select('*')
                    .eq('id', jobId)
                    .single();

                if (error) throw error;
                setJob(data);
            } catch (err: any) {
                console.error("Error fetching job:", err);
                setJob(null);
            } finally {
                setLoading(false);
            }
        };

        const fetchDailyLogs = async () => {
            setLogsLoading(true);
            try {
                const { data, error } = await supabase
                    .from('daily_logs')
                    .select('id, date, summary, log_type, status, user_id, users(name)')
                    .eq('job_id', jobId)
                    .order('date', { ascending: false })
                    .limit(5);

                if (error) throw error;
                setDailyLogs(data || []);
            } catch (err: any) {
                console.error("Error fetching daily logs:", err);
                setDailyLogs([]);
            } finally {
                setLogsLoading(false);
            }
        };

        const fetchVariationOrders = async () => {
            setVosLoading(true);
            try {
                const { data, error } = await supabase
                    .from('variation_orders')
                    .select('id, title, description, amount, status, created_at, requested_by, users(name)')
                    .eq('job_id', jobId)
                    .order('created_at', { ascending: false })
                    .limit(5);

                if (error) throw error;
                setVariationOrders(data || []);
            } catch (err: any) {
                console.error("Error fetching variation orders:", err);
                setVariationOrders([]);
            } finally {
                setVosLoading(false);
            }
        };

        fetchJob();
        fetchDailyLogs();
        fetchVariationOrders();
    }, [authReady, jobId, navigate, toast]);

    if (loading) return <LoadingStates.Card />;

    if (!job) {
        return (
            <div className="flex flex-col items-center justify-center p-12 text-center animate-fade-in">
                <h2 className="text-2xl font-bold mb-2">Job Not Found</h2>
                <p className="text-muted-foreground mb-6">The job you are looking for does not exist or you do not have permission to view it.</p>
                <Button onClick={() => navigate('/jobs')} variant="outline">
                    <ArrowLeft className="mr-2 h-4 w-4" /> Back to Jobs
                </Button>
            </div>
        );
    }

    // Format Date
    const formatDate = (dateStr?: string) => {
        if (!dateStr) return "N/A";
        return new Date(dateStr).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    };

    const formatShortDate = (dateStr?: string) => {
        if (!dateStr) return "N/A";
        return new Date(dateStr).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const getVOStatusBadge = (status: string) => {
        switch (status.toLowerCase()) {
            case 'accepted': return { variant: 'approved' as const, label: 'Accepted' };
            case 'declined': return { variant: 'rejected' as const, label: 'Declined' };
            default: return { variant: 'pending' as const, label: 'Pending' };
        }
    };

    const getLogTypeBadge = (logType: string) => {
        switch (logType.toLowerCase()) {
            case 'subcon_log': return { variant: 'outline' as const, label: 'SubCon Log' };
            case 'client_log': return { variant: 'outline' as const, label: 'Client Log' };
            default: return { variant: 'outline' as const, label: 'General' };
        }
    };

    // Check if user can add daily log (Sub-Contractor or Project Coordinator)
    const canAddDailyLog = user?.role === 'Sub-Contractor' || user?.role === 'Project Coordinator';

    // Check if user can create VO (Main-Contractor only)
    const canCreateVO = user?.role === 'Main-Contractor';

    // Check if user can edit job (Main-Contractor only)
    const canEditJob = user?.role === 'Main-Contractor';

    const handleEditStatus = () => {
        setEditedStatus(job.status);
        setEditedProgress(job.progress);
        setIsEditingStatus(true);
    };

    const handleCancelEdit = () => {
        setIsEditingStatus(false);
        setEditedStatus('');
        setEditedProgress(0);
    };

    const handleSaveStatus = async () => {
        if (!jobId) return;

        setIsSaving(true);
        try {
            const { error } = await supabase
                .from('jobs')
                .update({
                    status: editedStatus,
                    progress: editedProgress,
                })
                .eq('id', jobId);

            if (error) throw error;

            // Update local state
            setJob(prev => prev ? { ...prev, status: editedStatus, progress: editedProgress } : null);
            setIsEditingStatus(false);

            toast({
                title: 'Success',
                description: 'Project status updated successfully',
            });
        } catch (err: any) {
            console.error('Error updating status:', err);
            toast({
                title: 'Error',
                description: err.message || 'Failed to update project status',
                variant: 'destructive',
            });
        } finally {
            setIsSaving(false);
        }
    };

    const getStatusVariant = (status: string) => {
        switch (status.toLowerCase()) {
            case 'completed': return 'approved';
            case 'active': return 'in-progress';
            case 'in-progress': return 'in-progress';
            default: return 'pending';
        }
    };

    const navItems = [
        {
            title: "Daily Logs",
            description: "View site reports & client updates",
            icon: <FileText className="h-6 w-6 text-blue-500" />,
            path: `/jobs/${jobId}/logs`,
        },
        {
            title: "Schedule",
            description: "Project timeline & milestones",
            icon: <Calendar className="h-6 w-6 text-purple-500" />,
            path: `/jobs/${jobId}/schedule`, // Route check: /jobs/:jobId/schedule needs existence
        },
        {
            title: "Gantt Chart",
            description: "Visual progress tracking",
            icon: <Layout className="h-6 w-6 text-orange-500" />,
            path: `/jobs/${jobId}/gantt-charts`, // Route check: /jobs/:jobId/gantt-charts
        },
        {
            title: "Variation Orders",
            description: "Manage VOs and approvals",
            icon: <Receipt className="h-6 w-6 text-red-500" />,
            path: `/jobs/${jobId}/variation-orders`, // Route check: /jobs/:jobId/variation-orders
        }
    ];

    return (
        <div className="space-y-8 animate-fade-in max-w-7xl mx-auto">
            {/* 1. Header */}
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                <div className="flex items-start gap-4">
                    <Button variant="ghost" size="icon" onClick={() => navigate('/jobs')}>
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight text-foreground">{job.title}</h1>
                        <div className="flex items-center gap-4 mt-2 text-muted-foreground">
                            <div className="flex items-center gap-1.5">
                                <MapPin className="h-4 w-4" />
                                <span>{job.location}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <User className="h-4 w-4" />
                                <span>Client: {job.client}</span>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <Badge variant={getStatusVariant(job.status)} className="text-sm px-3 py-1 h-fit capitalize">
                        {job.status.replace('-', ' ')}
                    </Badge>
                    {canEditJob && (
                        <Button variant="outline" size="sm" onClick={() => navigate(`/jobs/${jobId}/edit`)}>
                            <Edit className="h-4 w-4 mr-2" />
                            Edit Job
                        </Button>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Main Content: Summary & Progress */}
                <div className="lg:col-span-2 space-y-8">
                    {/* 2. Job Summary */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg flex items-center gap-2">
                                <ClipboardList className="h-5 w-5 text-primary" />
                                Job Overview
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-1">
                                <p className="text-sm font-medium text-muted-foreground">Client Name</p>
                                <p className="text-base font-medium">{job.client}</p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-sm font-medium text-muted-foreground">Location</p>
                                <p className="text-base font-medium">{job.location}</p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-sm font-medium text-muted-foreground">Start Date</p>
                                <p className="text-base font-medium">{formatDate(job.start_date)}</p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-sm font-medium text-muted-foreground">End Date</p>
                                <p className="text-base font-medium">{formatDate(job.end_date)}</p>
                            </div>
                            <div className="space-y-1 md:col-span-2">
                                <p className="text-xs text-muted-foreground mt-2">Created on {formatDate(job.created_at)}</p>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Project Status Update Card */}
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between">
                            <CardTitle className="text-lg flex items-center gap-2">
                                <BarChart3 className="h-5 w-5 text-primary" />
                                Project Status
                            </CardTitle>
                            {canEditJob && !isEditingStatus && (
                                <Button variant="outline" size="sm" onClick={handleEditStatus}>
                                    <Edit className="h-4 w-4 mr-2" />
                                    Update Status
                                </Button>
                            )}
                        </CardHeader>
                        <CardContent className="space-y-6">
                            {isEditingStatus ? (
                                <>
                                    <div className="space-y-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="status">Status</Label>
                                            <Select value={editedStatus} onValueChange={setEditedStatus}>
                                                <SelectTrigger id="status">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="pending">Pending</SelectItem>
                                                    <SelectItem value="in-progress">In Progress</SelectItem>
                                                    <SelectItem value="on-hold">On Hold</SelectItem>
                                                    <SelectItem value="completed">Completed</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="progress">Progress: {editedProgress}%</Label>
                                            <Input
                                                id="progress"
                                                type="number"
                                                min="0"
                                                max="100"
                                                value={editedProgress}
                                                onChange={(e) => setEditedProgress(Math.min(100, Math.max(0, parseInt(e.target.value) || 0)))}
                                            />
                                            <Progress value={editedProgress} className="h-2" />
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button onClick={handleSaveStatus} disabled={isSaving}>
                                            <Save className="h-4 w-4 mr-2" />
                                            {isSaving ? 'Saving...' : 'Save Changes'}
                                        </Button>
                                        <Button variant="outline" onClick={handleCancelEdit} disabled={isSaving}>
                                            <X className="h-4 w-4 mr-2" />
                                            Cancel
                                        </Button>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="space-y-4">
                                        <div className="space-y-2">
                                            <p className="text-sm font-medium text-muted-foreground">Current Status</p>
                                            <Badge variant={getStatusVariant(job.status)} className="text-sm px-3 py-1 capitalize">
                                                {job.status.replace('-', ' ')}
                                            </Badge>
                                        </div>
                                        <div className="space-y-2">
                                            <div className="flex justify-between items-center">
                                                <p className="text-sm font-medium text-muted-foreground">Progress</p>
                                                <p className="text-sm font-bold">{job.progress}%</p>
                                            </div>
                                            <Progress value={job.progress} className="h-3" />
                                        </div>
                                    </div>
                                </>
                            )}
                        </CardContent>
                    </Card>

                    {/* 3. Progress Section */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg flex items-center gap-2">
                                <BarChart3 className="h-5 w-5 text-accent" />
                                Progress Tracking
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex items-center justify-between">
                                <span className="font-medium text-lg">{job.progress}% Complete</span>
                                <Badge variant={job.progress === 100 ? "approved" : "outline"}>
                                    {job.progress === 100 ? "Completed" : "In Progress"}
                                </Badge>
                            </div>
                            <Progress value={job.progress} className="h-3" />
                            <p className="text-sm text-muted-foreground">
                                Progress is calculated from submitted daily logs and milestones.
                            </p>
                        </CardContent>
                    </Card>

                    {/* 4. Recent Daily Logs - Requirements 5.4 */}
                    <Card>
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-lg flex items-center gap-2">
                                    <FileText className="h-5 w-5 text-blue-500" />
                                    Recent Daily Logs
                                </CardTitle>
                                {canAddDailyLog && (
                                    <Button variant="outline" size="sm" onClick={() => navigate(`/jobs/${jobId}/logs/add`)}>
                                        <Plus className="h-4 w-4 mr-2" />
                                        Add Log
                                    </Button>
                                )}
                            </div>
                        </CardHeader>
                        <CardContent>
                            {logsLoading ? (
                                <LoadingStates.List />
                            ) : dailyLogs.length === 0 ? (
                                <EmptyState
                                    type="logs"
                                    title="No daily logs yet"
                                    description="Start documenting project activities by adding your first daily log."
                                    actionLabel={canAddDailyLog ? "Add Daily Log" : undefined}
                                    onAction={canAddDailyLog ? () => navigate(`/jobs/${jobId}/logs/add`) : undefined}
                                />
                            ) : (
                                <div className="space-y-3">
                                    {dailyLogs.map((log) => (
                                        <div
                                            key={log.id}
                                            className="flex items-start justify-between p-4 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                                            onClick={() => navigate(`/daily-logs/${log.id}`)}
                                        >
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <Badge {...getLogTypeBadge(log.log_type)} className="text-xs">
                                                        {getLogTypeBadge(log.log_type).label}
                                                    </Badge>
                                                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                                                        <Clock className="h-3 w-3" />
                                                        {formatShortDate(log.date)}
                                                    </span>
                                                </div>
                                                <p className="text-sm font-medium text-foreground line-clamp-2">{log.summary || 'No summary'}</p>
                                                <p className="text-xs text-muted-foreground mt-1">By {log.users?.name || 'Unknown'}</p>
                                            </div>
                                        </div>
                                    ))}
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="w-full"
                                        onClick={() => navigate(`/daily-logs?job=${jobId}`)}
                                    >
                                        View All Logs
                                    </Button>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* 5. Recent Variation Orders - Requirements 5.4 */}
                    <Card>
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-lg flex items-center gap-2">
                                    <Receipt className="h-5 w-5 text-red-500" />
                                    Variation Orders
                                </CardTitle>
                                {canCreateVO && (
                                    <Button variant="outline" size="sm" onClick={() => navigate(`/jobs/${jobId}/variation-orders`)}>
                                        <Plus className="h-4 w-4 mr-2" />
                                        Create VO
                                    </Button>
                                )}
                            </div>
                        </CardHeader>
                        <CardContent>
                            {vosLoading ? (
                                <LoadingStates.List />
                            ) : variationOrders.length === 0 ? (
                                <EmptyState
                                    type="general"
                                    title="No variation orders"
                                    description="No scope changes have been requested for this project yet."
                                    actionLabel={canCreateVO ? "Create Variation Order" : undefined}
                                    onAction={canCreateVO ? () => navigate(`/jobs/${jobId}/variation-orders`) : undefined}
                                />
                            ) : (
                                <div className="space-y-3">
                                    {variationOrders.map((vo) => {
                                        const statusBadge = getVOStatusBadge(vo.status);
                                        return (
                                            <div
                                                key={vo.id}
                                                className="flex items-start justify-between p-4 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                                                onClick={() => navigate(`/jobs/${jobId}/variation-orders`)}
                                            >
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <h4 className="text-sm font-semibold text-foreground">{vo.title}</h4>
                                                        <Badge variant={statusBadge.variant} className="text-xs">
                                                            {statusBadge.label}
                                                        </Badge>
                                                    </div>
                                                    <p className="text-sm text-muted-foreground line-clamp-1">{vo.description}</p>
                                                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                                                        <span>Amount: ${vo.amount.toLocaleString()}</span>
                                                        <span>Requested by {vo.users?.name || 'Unknown'}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="w-full"
                                        onClick={() => navigate(`/jobs/${jobId}/variation-orders`)}
                                    >
                                        View All Variation Orders
                                    </Button>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* 6. Navigation Hub (Sidebar style on Desktop) */}
                <div className="lg:col-span-1">
                    <div className="flex flex-col gap-4 sticky top-6">
                        <h3 className="font-semibold text-muted-foreground uppercase text-sm tracking-wider mb-2">Project Modules</h3>
                        {navItems.map((item) => (
                            <Card
                                key={item.title}
                                className="hover:shadow-md transition-all cursor-pointer border-l-4 hover:border-l-primary group"
                                onClick={() => navigate(item.path)}
                                style={{ borderLeftColor: 'transparent' }}
                            >
                                <CardContent className="p-4 flex items-center gap-4">
                                    <div className="p-2 rounded-full bg-muted group-hover:bg-background transition-colors">
                                        {item.icon}
                                    </div>
                                    <div>
                                        <h4 className="font-semibold text-foreground">{item.title}</h4>
                                        <p className="text-xs text-muted-foreground">{item.description}</p>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
