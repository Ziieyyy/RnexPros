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
import { ArrowLeft, MapPin, Calendar, Layout, FileText, BarChart3, Receipt, ClipboardList, User } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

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

export default function JobDetailPage() {
    const { jobId } = useParams<{ jobId: string }>();
    const navigate = useNavigate();
    const { user, authReady } = useAuth();
    const { toast } = useToast();

    const [job, setJob] = useState<Job | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!authReady) return;
        if (!jobId) return;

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

        fetchJob();
    }, [authReady, jobId]);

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

    const getStatusVariant = (status: string) => {
        switch (status) {
            case 'completed': return 'approved';
            case 'in-progress': return 'in-progress';
            default: return 'pending'; // maps to outline or secondary often, but pending works if defined in Badge variants
        }
    };

    // Format Date
    const formatDate = (dateStr?: string) => {
        if (!dateStr) return "N/A";
        return new Date(dateStr).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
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
                                <User className="h-4 w-4" /> {/* User icon imported from lucide-react? Wait, I didn't import User in my list. Checking imports. */}
                                <span>Client: {job.client}</span>
                            </div>
                        </div>
                    </div>
                </div>
                <Badge variant={getStatusVariant(job.status)} className="text-sm px-3 py-1 h-fit capitalize">
                    {job.status.replace('-', ' ')}
                </Badge>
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
                </div>

                {/* 4. Navigation Hub (Sidebar style on Desktop) */}
                <div className="lg:col-span-1">
                    <div className="flex flex-col gap-4 sticky top-6">
                        <h3 className="font-semibold text-muted-foreground uppercase text-sm tracking-wider mb-2">Project Modules</h3>
                        {navItems.map((item) => (
                            <Card
                                key={item.title}
                                className="hover:shadow-md transition-all cursor-pointer border-l-4 hover:border-l-primary group"
                                onClick={() => navigate(item.path)}
                                style={{ borderLeftColor: 'transparent' }} // Default state override?? No, use hover class.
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
