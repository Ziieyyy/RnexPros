import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { LoadingStates } from "@/components/shared/LoadingStates";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, MapPin, ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

interface Job {
    id: string;
    title: string;
    client: string;
    location: string;
    status: string;
    progress: number;
}

interface JobSelectionPageProps {
    title: string;
    description: string;
    basePath: string; // e.g. "/jobs/{id}/logs" -> we will replace {id}
}

export default function JobSelectionPage({ title, description, basePath }: JobSelectionPageProps) {
    const navigate = useNavigate();
    const { user, authReady } = useAuth();
    const [jobs, setJobs] = useState<Job[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");

    useEffect(() => {
        if (!authReady) return;

        const fetchJobs = async () => {
            setLoading(true);
            try {
                const { data, error } = await supabase
                    .from('jobs')
                    .select('id, title, client, location, status, progress')
                    .neq('status', 'completed') // Usually show active jobs for selection, or maybe all. DFD doesn't specify. Let's show all but sort by active.
                    .order('created_at', { ascending: false });

                if (error) throw error;
                setJobs(data || []);
            } catch (err) {
                console.error("Error fetching jobs:", err);
            } finally {
                setLoading(false);
            }
        };

        fetchJobs();
    }, [authReady]);

    const filteredJobs = jobs.filter(job =>
        job.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        job.client.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleJobSelect = (jobId: string) => {
        // basePath might be "/jobs/:jobId/logs"
        // We construct the path by identifying where the ID goes. 
        // For simplicity, let's assume basePath supports simple concatenation or replacement.
        // Better: The prop 'basePath' could be a function or a pattern.
        // Let's use a pattern: "/jobs/:id/logs"
        const path = basePath.replace(':id', jobId);
        navigate(path);
    };

    if (loading) return <LoadingStates.CardsGrid />;

    return (
        <div className="space-y-6 animate-fade-in max-w-7xl mx-auto">
            <div className="flex flex-col gap-2">
                <h1 className="text-3xl font-bold text-foreground">{title}</h1>
                <p className="text-muted-foreground">{description}</p>
            </div>

            <div className="flex w-full md:max-w-sm items-center space-x-2">
                <Input
                    placeholder="Search active jobs..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="bg-background"
                    icon={<Search size={16} />}
                />
            </div>

            {filteredJobs.length === 0 ? (
                <div className="text-center py-12 bg-muted/30 rounded-lg border border-dashed">
                    <p className="text-muted-foreground">No active jobs found matching your search.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredJobs.map(job => (
                        <Card
                            key={job.id}
                            className="group hover:border-primary/50 transition-all cursor-pointer hover:shadow-md"
                            onClick={() => handleJobSelect(job.id)}
                        >
                            <CardHeader className="pb-3">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <CardTitle className="text-lg group-hover:text-primary transition-colors">{job.title}</CardTitle>
                                        <CardDescription className="flex items-center gap-1 mt-1">
                                            <MapPin size={12} /> {job.location}
                                        </CardDescription>
                                    </div>
                                    <Badge variant={job.status === 'in-progress' ? 'in-progress' : 'outline'}>
                                        {job.status.replace('-', ' ')}
                                    </Badge>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="flex justify-between items-center text-sm text-muted-foreground mb-4">
                                    <span>Client: <span className="text-foreground font-medium">{job.client}</span></span>
                                    <span>{job.progress}%</span>
                                </div>
                                <div className="w-full bg-secondary h-1.5 rounded-full overflow-hidden">
                                    <div className="bg-primary h-full rounded-full" style={{ width: `${job.progress}%` }} />
                                </div>

                                <div className="mt-4 flex justify-end">
                                    <span className="text-xs font-semibold text-primary flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                                        Select Job <ArrowRight size={12} />
                                    </span>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
