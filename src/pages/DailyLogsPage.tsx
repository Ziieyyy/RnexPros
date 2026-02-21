import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Calendar,
  ClipboardList,
  MapPin,
  Paperclip,
  Plus,
  Search,
  ShieldCheck,
  User,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { supabaseUtils } from "@/lib/supabase-utils";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { LoadingStates, Skeleton } from "@/components/shared/LoadingStates";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/shared/EmptyState";
import { JobContextValidator } from "@/components/shared/JobContextValidator";
import { JobSelectionInterface } from "@/components/shared/JobSelectionInterface";

interface JobCardItem {
  id: string;
  title: string;
  client: string | null;
  location: string | null;
  status: string;
  progress: number;
}

type LogType = "subcon_log" | "client_log" | "general";

type LogStatus = "draft" | "pending" | "approved" | "rejected";

interface TimelineLogItem {
  id: string;
  date: string;
  createdBy: string;
  createdByRole: string;
  logType: LogType;
  workDone: string;
  pendingWork: string;
  issuesText: string;
  attachments: Array<{ id: string; fileUrl: string }>;
  status: LogStatus;
  isFinal: boolean;
  parentLogId: string | null;
}

interface JobSummary {
  id: string;
  title: string;
  client: string | null;
  location: string | null;
  status: string;
  progress: number;
  start_date: string | null;
  end_date: string | null;
}

export default function DailyLogsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, authReady } = useAuth();

  const jobId = searchParams.get("job") || "";
  const debugEnabled = searchParams.get("debug") === "1";

  return (
    <JobContextValidator
      renderJobSelection={() => (
        <JobSelectionInterface
          title="Daily Logs"
          description="Please select a job to view daily logs"
        />
      )}
    >
      <DailyLogsContent jobId={jobId} debugEnabled={debugEnabled} />
    </JobContextValidator>
  );
}

// Separate component for the actual daily logs content
function DailyLogsContent({ jobId, debugEnabled }: { jobId: string; debugEnabled: boolean }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, authReady } = useAuth();

  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [jobSummary, setJobSummary] = useState<JobSummary | null>(null);
  const [logs, setLogs] = useState<TimelineLogItem[]>([]);
  const [expandedLogs, setExpandedLogs] = useState<Record<string, boolean>>({});
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [debugInfo, setDebugInfo] = useState<{
    rawLogsCount: number;
    visibleLogsCount: number;
    attachmentsCount: number;
  } | null>(null);

  const canCreateLog = user?.role === "Sub-Contractor" || user?.role === "Project Coordinator";

  const formatDate = (value: string | null) => {
    if (!value) return "—";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString();
  };

  const normalizeLogType = (raw: unknown): LogType => {
    const s = String(raw || "").toLowerCase().trim();
    if (s === "subcon_log" || s === "subcon" || s === "sub-con" || s === "sub-contractor" || s === "subcontractor") {
      return "subcon_log";
    }
    if (s === "client_log" || s === "client" || s === "customer") {
      return "client_log";
    }
    return "general";
  };

  const normalizeLogStatus = (raw: unknown): LogStatus => {
    const s = String(raw || "").toLowerCase().trim();
    if (s === "draft") return "draft";
    if (s === "submitted" || s === "pending" || s === "in_review" || s === "in review") return "pending";
    if (s === "reviewed" || s === "rejected") return "rejected";
    if (s === "approved") return "approved";
    return "pending";
  };

  const getJobStatusBadge = (status: string) => {
    const s = (status || "").toLowerCase();
    if (s === "completed") return { className: "bg-green-100 text-green-700 border-green-200", label: "Completed" };
    if (s === "in-progress" || s === "in progress") return { className: "bg-blue-100 text-blue-700 border-blue-200", label: "In Progress" };
    if (s === "pending") return { className: "bg-yellow-100 text-yellow-800 border-yellow-200", label: "Pending" };
    if (s === "new-project" || s === "new project") return { className: "bg-gray-100 text-gray-700 border-gray-200", label: "New Project" };
    return { className: "bg-gray-100 text-gray-700 border-gray-200", label: status || "Pending" };
  };

  const getLogStatusBadge = (status: LogStatus) => {
    switch (status) {
      case "draft":
        return { variant: "outline" as const, label: "Draft" };
      case "pending":
        return { variant: "pending" as const, label: "Submitted" };
      case "approved":
        return { variant: "approved" as const, label: "Approved" };
      case "rejected":
        return { variant: "rejected" as const, label: "Reviewed" };
      default:
        return { variant: "outline" as const, label: "Submitted" };
    }
  };

  const getLogRoleBadge = (logType: LogType) => {
    if (logType === "subcon_log") return { className: "bg-blue-50 text-blue-700 border-blue-200", label: "Sub-Con Log" };
    if (logType === "client_log") return { className: "bg-purple-50 text-purple-700 border-purple-200", label: "Client Log" };
    return { className: "bg-gray-50 text-gray-700 border-gray-200", label: "General" };
  };

  // Load job summary + logs
  useEffect(() => {
    if (!authReady) return;
    if (!user) return;
    if (!jobId) return;

    const fetchSummaryAndLogs = async () => {

      setLogsLoading(true);
      setLogsError(null);
      setDebugInfo(null);

      let fetchedJobSummary: JobSummary | null = null;

      try {
        const { data: jobRow, error: jobError } = await supabase
          .from("jobs")
          .select("id, title, client, location, status, progress, start_date, end_date")
          .eq("id", jobId)
          .single();

        if (jobError) {
          // Redirect ONLY if the job truly does not exist.
          // For permission/RLS errors, keep the query param and surface an error banner.
          console.error(jobError);
          const msg = String((jobError as any)?.message || "");
          const code = String((jobError as any)?.code || "");

          const notFound = code === "PGRST116" || msg.toLowerCase().includes("0 rows");
          if (notFound) {
            setSearchParams({}, { replace: true });
            navigate("/daily-logs", { replace: true });
            return;
          }

          setLogsError("Unable to load this job. Please select a job you have access to.");
          setLogs([]);
          return;
        }

        fetchedJobSummary = jobRow as JobSummary;
        setJobSummary(fetchedJobSummary);

        const logsRows = await supabaseUtils.fetchDailyLogsByJob(jobId);

        // Role visibility rules (DFD)
        const rawLogsCount = (logsRows || []).length;

        const visibleLogs = (logsRows || []).filter((l: any) => {
          const t = normalizeLogType(l.log_type);

          if (user.role === "Main-Contractor") return true;

          if (user.role === "Sub-Contractor") {
            return t === "subcon_log" && l.user_id === user.id;
          }

          if (user.role === "Project Coordinator") {
            // Coordinator bridges both types
            return t === "subcon_log" || t === "client_log";
          }

          if (user.role === "Client") {
            return t === "client_log";
          }

          return false;
        });

        // Attachments from log_attachments table (real DB)
        const logIds = visibleLogs.map((l: any) => l.id).filter(Boolean);
        const attachmentsByLogId = new Map<string, Array<{ id: string; fileUrl: string }>>();
        let attachmentsCount = 0;
        if (logIds.length > 0) {
          const { data: attachmentsRows } = await supabase
            .from("log_attachments")
            .select("id, log_id, file_url")
            .in("log_id", logIds);

          attachmentsCount = (attachmentsRows || []).length;

          (attachmentsRows || []).forEach((a: any) => {
            const key = String(a.log_id);
            const list = attachmentsByLogId.get(key) || [];
            list.push({ id: String(a.id), fileUrl: String(a.file_url) });
            attachmentsByLogId.set(key, list);
          });
        }

        const mapped: TimelineLogItem[] = visibleLogs.map((l: any) => {
          const logType = normalizeLogType(l.log_type);

          const issuesText = Array.isArray(l.issues)
            ? l.issues
                .map((i: any) => i?.description)
                .filter(Boolean)
                .join("\n")
            : "";

          return {
            id: String(l.id),
            date: l.date ? new Date(l.date).toLocaleDateString() : "—",
            createdBy: l.user?.name || "—",
            createdByRole: l.user?.role || "—",
            logType,
            workDone: l.work_done || l.summary || "—",
            pendingWork: l.work_pending || "—",
            issuesText: issuesText || "",
            attachments: attachmentsByLogId.get(String(l.id)) || [],
            status: normalizeLogStatus(l.status),
            isFinal: Boolean(l.is_final),
            parentLogId: l.parent_log_id || null,
          };
        });

        setLogs(mapped);

        if (debugEnabled) {
          setDebugInfo({
            rawLogsCount,
            visibleLogsCount: visibleLogs.length,
            attachmentsCount,
          });
        }
      } catch (err: any) {
        console.error(err);
        setLogsError("Unable to load daily logs. Please try again.");
        setLogs([]);

        // Keep job context if we already fetched it successfully
        if (fetchedJobSummary) {
          setJobSummary(fetchedJobSummary);
        }

        if (debugEnabled) {
          setDebugInfo({ rawLogsCount: 0, visibleLogsCount: 0, attachmentsCount: 0 });
        }
      } finally {
        setLogsLoading(false);
      }
    };

    fetchSummaryAndLogs();
  }, [authReady, user, jobId, debugEnabled]);

  // Show loading state during initial load
  if (logsLoading && !jobSummary) {
    return (
      <div className="space-y-6 animate-fade-in max-w-7xl mx-auto">
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
        <LoadingStates.Table />
      </div>
    );
  }

  // Show empty state if job summary couldn't be loaded
  if (!jobSummary) {
    return (
      <div className="space-y-6 animate-fade-in max-w-7xl mx-auto">
        <EmptyState
          type="general"
          title="Unable to load job details"
          onAction={() => {
            window.location.href = window.location.pathname;
          }}
          actionLabel="Select Different Job"
        />
      </div>
    );
  }

  const breadcrumbTitle = `Daily Logs / ${jobSummary.title}`;
  const jobStatusUi = getJobStatusBadge(jobSummary.status);

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{breadcrumbTitle}</h1>
          <div className="mt-2 flex flex-col sm:flex-row sm:items-center gap-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <MapPin size={14} /> {jobSummary.location || "—"}
            </span>
            <span className="hidden sm:inline">•</span>
            <span>Client: {jobSummary.client || "—"}</span>
            <span className="hidden sm:inline">•</span>
            <Badge
              variant="outline"
              className={cn("w-fit px-2.5 py-0.5 rounded-full font-medium border", jobStatusUi.className)}
            >
              {jobStatusUi.label}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canCreateLog && (
            <Button
              variant="accent"
              onClick={() => navigate(`/jobs/${jobId}/logs/add`)}
            >
              <Plus size={16} className="mr-2" /> Add Daily Log
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => {
              window.location.href = window.location.pathname;
            }}
          >
            Change Job
          </Button>
        </div>
      </div>

      {logsError && (
        <div className="border border-destructive/30 bg-destructive/10 text-destructive rounded-lg p-4">
          <p className="font-medium">{logsError}</p>
        </div>
      )}

      {debugEnabled && (
        <div className="border rounded-lg p-4 bg-muted/10">
          <p className="text-sm font-semibold text-foreground">Debug</p>
          <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
            <div>
              <p className="text-muted-foreground">User</p>
              <p className="font-medium break-all">{user?.name} ({user?.role})</p>
              <p className="text-xs text-muted-foreground break-all">{user?.id}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Job ID</p>
              <p className="font-medium break-all">{jobId}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Logs</p>
              <p className="font-medium">raw: {debugInfo?.rawLogsCount ?? '—'} | visible: {debugInfo?.visibleLogsCount ?? '—'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Attachments</p>
              <p className="font-medium">{debugInfo?.attachmentsCount ?? '—'}</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            If raw is 0 but you have rows in DB, it’s usually RLS/permissions or job_id mismatch.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Timeline */}
        <div className="lg:col-span-2">
          {logs.length === 0 ? (
            <EmptyState
              type="general"
              title="No daily logs have been submitted for this job yet."
              actionLabel={canCreateLog ? "Create First Daily Log" : undefined}
              onAction={canCreateLog ? () => navigate(`/jobs/${jobId}/logs/add`) : undefined}
            />
          ) : (
            <div className="space-y-4">
              {logs.map((log) => {
                const roleUi = getLogRoleBadge(log.logType);
                const statusUi = getLogStatusBadge(log.status);
                const canComment =
                  user?.role === "Project Coordinator" ||
                  (user?.role === "Client" && log.logType === "client_log");

                const expanded = !!expandedLogs[log.id];

                return (
                  <div key={log.id} className="relative">
                    <div className="absolute left-0 top-0 bottom-0 w-px bg-border" />
                    <div className="flex gap-4">
                      <div className="flex flex-col items-center w-10 flex-shrink-0">
                        <div className="w-3 h-3 rounded-full bg-primary mt-2" />
                        <div className="flex-1" />
                      </div>

                      <Card
                        className={cn(
                          "w-full border shadow-sm",
                          log.logType === "subcon_log" && "bg-blue-50/20",
                          log.logType === "client_log" && "bg-purple-50/20"
                        )}
                      >
                        <CardContent className="p-5 space-y-4">
                          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                            <div className="space-y-1 min-w-0">
                              <p className="font-semibold text-foreground">{log.date}</p>
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <User size={14} />
                                <span className="truncate">Submitted by {log.createdBy}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge
                                variant="outline"
                                className={cn("px-2.5 py-0.5 rounded-full font-medium border", roleUi.className)}
                              >
                                {roleUi.label}
                              </Badge>
                              <Badge variant={statusUi.variant}>{statusUi.label}</Badge>
                              {/* Version Badge */}
                              {log.isFinal ? (
                                <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-300 text-xs">
                                  Final
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-300 text-xs">
                                  Working
                                </Badge>
                              )}
                            </div>
                          </div>

                          <div className={cn("grid grid-cols-1 md:grid-cols-2 gap-4", !expanded && "max-h-44 overflow-hidden")}> 
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase">
                                <ClipboardList size={14} /> Updates (Work Done)
                              </div>
                              <p className="text-sm text-foreground whitespace-pre-wrap">{log.workDone}</p>
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase">
                                <ClipboardList size={14} /> Pending Work
                              </div>
                              <p className="text-sm text-foreground whitespace-pre-wrap">{log.pendingWork}</p>
                            </div>
                          </div>

                          {log.issuesText && (
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase">
                                <ShieldCheck size={14} /> Issues
                              </div>
                              <p className="text-sm text-foreground whitespace-pre-wrap">{log.issuesText}</p>
                            </div>
                          )}

                          {log.attachments.length > 0 && (
                            <div className="space-y-2">
                              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase">
                                <Paperclip size={14} /> Attachments
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {log.attachments.slice(0, 6).map((a) => (
                                  <button
                                    key={a.id}
                                    type="button"
                                    className="w-16 h-16 rounded-md overflow-hidden border bg-muted hover:opacity-90"
                                    onClick={() => setPreviewUrl(a.fileUrl)}
                                  >
                                    <img
                                      src={a.fileUrl}
                                      alt="attachment"
                                      className="w-full h-full object-cover"
                                      loading="lazy"
                                    />
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="flex items-center justify-between pt-2 border-t">
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Paperclip size={14} />
                              <span>
                                {log.attachments.length > 0
                                  ? `${log.attachments.length} photos`
                                  : "No attachments"}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setExpandedLogs((prev) => ({ ...prev, [log.id]: !expanded }))}
                              >
                                {expanded ? "Collapse" : "Expand"}
                              </Button>

                              {canComment && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => navigate(`/daily-logs/${log.id}`)}
                                >
                                  Comment
                                </Button>
                              )}

                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => navigate(`/daily-logs/${log.id}`)}
                              >
                                View
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Job summary */}
        <div className="lg:col-span-1">
          <Card variant="elevated" className="sticky top-6">
            <CardHeader>
              <CardTitle className="text-lg">Job Summary</CardTitle>
              <CardDescription className="truncate">{jobSummary.title}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Status</span>
                {(() => {
                  const ui = getJobStatusBadge(jobSummary.status);
                  return (
                    <Badge variant="outline" className={cn("px-2.5 py-0.5 rounded-full font-medium border", ui.className)}>
                      {ui.label}
                    </Badge>
                  );
                })()}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Progress</span>
                  <span className="font-medium text-foreground">{Math.round(jobSummary.progress || 0)}%</span>
                </div>
                <Progress value={Math.round(jobSummary.progress || 0)} className="h-2" />
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin size={14} />
                  <span className="truncate">{jobSummary.location || "—"}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Calendar size={14} />
                  <span>
                    {formatDate(jobSummary.start_date)} - {formatDate(jobSummary.end_date)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Mobile: Floating Add Log */}
      {canCreateLog && (
        <Button
          variant="accent"
          className="fixed bottom-6 right-6 shadow-lg lg:hidden"
          onClick={() => navigate(`/jobs/${jobId}/logs/add`)}
        >
          <Plus size={18} className="mr-2" /> Add Log
        </Button>
      )}

      {/* Attachment Preview */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setPreviewUrl(null)}
        >
          <div className="max-w-5xl w-full" onClick={(e) => e.stopPropagation()}>
            <div className="bg-card rounded-lg overflow-hidden border">
              <div className="p-3 border-b flex items-center justify-between">
                <span className="text-sm font-medium">Attachment Preview</span>
                <Button variant="ghost" size="sm" onClick={() => setPreviewUrl(null)}>
                  Close
                </Button>
              </div>
              <div className="bg-black flex items-center justify-center">
                <img src={previewUrl} alt="preview" className="max-h-[75vh] w-auto" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
