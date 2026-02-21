import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { Building2, FileText, AlertCircle, Clock } from "lucide-react";

interface ClientUpdate {
    id: string;
    job_id: string;
    update_text: string;
    created_at: string;
    // Supabase returns join as object (FK singular) or array (FK plural)
    jobs: { title: string } | null;
}

export default function ClientUpdatesPage() {
    const { user } = useAuth();
    const [updates, setUpdates] = useState<ClientUpdate[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!user) return;
        fetchUpdates();
    }, [user]);

    const fetchUpdates = async () => {
        setLoading(true);
        setError(null);
        try {
            // RLS on client_updates + job_members ensures clients only see their assigned jobs
            const { data, error: fetchError } = await supabase
                .from("client_updates")
                .select(`id, job_id, update_text, created_at, jobs ( title )`)
                .order("created_at", { ascending: false });

            if (fetchError) throw fetchError;

            // Supabase returns jobs as array due to relation — normalize to single object
            const normalized = (data ?? []).map((row: any) => ({
                ...row,
                jobs: Array.isArray(row.jobs) ? (row.jobs[0] ?? null) : row.jobs,
            })) as ClientUpdate[];

            setUpdates(normalized);
        } catch (err: any) {
            setError("Unable to load updates. Please try again.");
            console.error("ClientUpdatesPage fetch error:", err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-6 max-w-4xl mx-auto">
            {/* Header */}
            <div className="mb-8">
                <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-lg gradient-accent flex items-center justify-center">
                        <Building2 size={20} className="text-white" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-foreground">Project Updates</h1>
                        <p className="text-sm text-muted-foreground">
                            Updates from your assigned projects
                        </p>
                    </div>
                </div>
            </div>

            {/* Loading skeletons */}
            {loading && (
                <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="skeleton h-24 w-full rounded-xl" />
                    ))}
                </div>
            )}

            {/* Error */}
            {!loading && error && (
                <div className="flex items-start gap-3 bg-destructive/10 border border-destructive/30 rounded-xl p-5">
                    <AlertCircle size={18} className="text-destructive flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-destructive">{error}</p>
                </div>
            )}

            {/* Empty state */}
            {!loading && !error && updates.length === 0 && (
                <div className="text-center py-20">
                    <FileText size={48} className="text-muted-foreground/30 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-foreground mb-1">No updates yet</h3>
                    <p className="text-sm text-muted-foreground">
                        Your project coordinator will post updates here.
                    </p>
                </div>
            )}

            {/* Updates list */}
            {!loading && !error && updates.length > 0 && (
                <div className="space-y-4">
                    {updates.map((update) => (
                        <div
                            key={update.id}
                            className="bg-card border border-border rounded-xl p-5 shadow-card hover:shadow-elevated transition-shadow"
                        >
                            {/* Project name */}
                            <div className="flex items-center gap-2 mb-3">
                                <Building2 size={14} className="text-accent" />
                                <span className="text-sm font-semibold text-accent">
                                    {update.jobs?.title ?? "Project"}
                                </span>
                            </div>

                            {/* Update text */}
                            <p className="text-sm text-foreground leading-relaxed mb-3">
                                {update.update_text}
                            </p>

                            {/* Timestamp */}
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Clock size={12} />
                                <span>
                                    {new Date(update.created_at).toLocaleDateString("en-MY", {
                                        day: "numeric",
                                        month: "long",
                                        year: "numeric",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                    })}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
