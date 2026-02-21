import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabaseUtils } from "@/lib/supabase-utils";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import {
  ArrowLeft,
  Calendar,
  User,
  Cloud,
  Users,
  Clock,
  MapPin,
  CheckCircle,
  AlertTriangle,
  Image as ImageIcon,
  FileText,
  MessageSquare,
  Send,
  X,
  Copy,
  ExternalLink,
  Upload,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { LoadingStates } from "@/components/shared/LoadingStates";
import { cn } from "@/lib/utils";
import { AppModal } from "@/components/shared/AppModal";

type LogType = "subcon_log" | "client_log" | "general";
type LogStatus = "draft" | "pending" | "approved" | "rejected";

interface DailyLogDetail {
  id: string;
  job_id: string;
  user_id: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  workers_on_site: number | null;
  weather_condition: string | null;
  temperature: string | null;
  humidity: string | null;
  scope_exterior: string | null;
  scope_exterior_other: string | null;
  scope_interior: string | null;
  scope_interior_other: string | null;
  summary: string | null;
  work_done: string | null;
  work_pending: string | null;
  safety_incident: boolean;
  safety_details: string | null;
  issues: any[];
  status: LogStatus;
  log_type: LogType;
  viewed_by: string[] | null;
  is_final: boolean;
  parent_log_id: string | null;
  created_at: string;
  updated_at: string;
  user: {
    name: string;
    role: string;
  };
  job: {
    title: string;
    client: string | null;
  };
}

interface LogViewer {
  id: string;
  name: string;
  role: string;
}

interface LogAttachment {
  id: string;
  file_url: string;
  file_name: string | null;
  file_description_id: string | null;
  file_description?: {
    id: string;
    description: string;
    category: string;
  } | null;
}

interface LogComment {
  id: string;
  comment: string;
  created_at: string;
  user: {
    name: string;
    role: string;
  };
}

export default function DailyLogDetailPage() {
  const navigate = useNavigate();
  const { logId } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();

  const [logDetail, setLogDetail] = useState<DailyLogDetail | null>(null);
  const [attachments, setAttachments] = useState<LogAttachment[]>([]);
  const [comments, setComments] = useState<LogComment[]>([]);
  const [viewers, setViewers] = useState<LogViewer[]>([]);
  const [relatedLog, setRelatedLog] = useState<DailyLogDetail | null>(null); // Working or Final version
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [editingDescriptionId, setEditingDescriptionId] = useState<string | null>(null);
  const [editingDescriptionText, setEditingDescriptionText] = useState("");
  const [isSavingDescription, setIsSavingDescription] = useState(false);
  const [isCreatingFinal, setIsCreatingFinal] = useState(false);
  const [showCreateFinalModal, setShowCreateFinalModal] = useState(false);

  // Comment form
  const [newComment, setNewComment] = useState("");
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  // Photo upload from detail page
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !logId || !user || !logDetail) return;

    setIsUploadingPhoto(true);
    try {
      for (const photo of files) {
        const fileExt = photo.name.split('.').pop();
        const fileName = `${logId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
        const filePath = `daily-logs/${fileName}`;

        // Upload to storage
        const { error: uploadError } = await supabase.storage
          .from('attachments')
          .upload(filePath, photo, { cacheControl: '3600', upsert: false });

        if (uploadError) {
          console.error('Upload error:', uploadError);
          toast({ title: "Upload Failed", description: uploadError.message, variant: "destructive" });
          continue;
        }

        // Get public URL
        const { data: { publicUrl } } = supabase.storage
          .from('attachments')
          .getPublicUrl(filePath);

        // Insert attachment record
        const { data: newAtt, error: insertError } = await supabase
          .from('log_attachments')
          .insert({
            log_id: logId,
            file_url: publicUrl,
            file_name: photo.name,
          })
          .select('id, file_url, file_name, file_description_id')
          .single();

        if (insertError) {
          console.error('Insert error:', insertError);
          toast({ title: "Save Failed", description: insertError.message, variant: "destructive" });
        } else if (newAtt) {
          setAttachments(prev => [...prev, { ...newAtt, file_description: null }]);
        }
      }

      toast({ title: "Photos Uploaded", description: `${files.length} photo(s) uploaded successfully.` });
    } catch (err: any) {
      console.error('Photo upload error:', err);
      toast({ title: "Error", description: err.message || "Failed to upload photos.", variant: "destructive" });
    } finally {
      setIsUploadingPhoto(false);
      // Reset the file input
      e.target.value = '';
    }
  };

  useEffect(() => {
    const fetchDailyLog = async () => {
      if (!logId) {
        toast({
          title: "Log Required",
          description: "Please select a daily log to view details.",
          variant: "destructive",
        });
        navigate('/daily-logs', { replace: true });
        return;
      }

      try {
        setIsLoading(true);
        setError(null);

        // Fetch log details
        const logData = await supabaseUtils.fetchDailyLogById(logId);

        if (!logData) {
          setError('Daily log not found or you do not have permission to view it');
          setIsLoading(false);
          return;
        }

        setLogDetail(logData as any);

        // Track that current user viewed this log
        if (user?.id) {
          try {
            await supabase.rpc('add_log_viewer', {
              log_id: logId,
              viewer_id: user.id
            });
          } catch (viewErr) {
            console.warn('Error tracking log view:', viewErr);
            // Don't fail the page if view tracking fails
          }
        }

        // Fetch viewers if viewed_by array exists
        if (logData.viewed_by && Array.isArray(logData.viewed_by) && logData.viewed_by.length > 0) {
          try {
            const { data: viewersData, error: viewersError } = await supabase
              .from('users')
              .select('id, name, role')
              .in('id', logData.viewed_by);

            if (viewersError) {
              console.warn('Error fetching viewers:', viewersError);
            } else {
              setViewers(viewersData || []);
            }
          } catch (viewersErr) {
            console.warn('Error fetching viewers:', viewersErr);
          }
        }

        // Fetch attachments with file descriptions
        const { data: attachmentsData, error: attachmentsError } = await supabase
          .from('log_attachments')
          .select(`
            id,
            file_url,
            file_name,
            file_description_id,
            file_description:file_descriptions!file_description_id(id, description, category)
          `)
          .eq('log_id', logId);

        if (attachmentsError) {
          console.warn('Error fetching attachments:', attachmentsError);
          // Don't fail the whole page if attachments fail
        } else {
          // Transform the data to handle the nested object properly
          const transformedAttachments = (attachmentsData || []).map((att: any) => ({
            ...att,
            file_description: Array.isArray(att.file_description)
              ? att.file_description[0] || null
              : att.file_description
          }));
          setAttachments(transformedAttachments);
        }

        // Fetch comments
        try {
          const commentsData = await supabaseUtils.fetchLogComments(logId);
          setComments(commentsData as any || []);
        } catch (commentsErr) {
          console.warn('Error fetching comments:', commentsErr);
          // Don't fail the whole page if comments fail
        }

        // Fetch related log (Working or Final version)
        try {
          let relatedLogId: string | null = null;

          if (logData.is_final && logData.parent_log_id) {
            // This is a Final log, fetch its Working version
            relatedLogId = logData.parent_log_id;
          } else if (!logData.is_final) {
            // This is a Working log, check if a Final version exists
            const { data: finalLog, error: finalError } = await supabase
              .from('daily_logs')
              .select('id')
              .eq('parent_log_id', logId)
              .eq('is_final', true)
              .maybeSingle();

            if (!finalError && finalLog) {
              relatedLogId = finalLog.id;
            }
          }

          if (relatedLogId) {
            const relatedData = await supabaseUtils.fetchDailyLogById(relatedLogId);
            if (relatedData) {
              setRelatedLog(relatedData as any);
            }
          }
        } catch (relatedErr) {
          console.warn('Error fetching related log:', relatedErr);
          // Don't fail the whole page if related log fetch fails
        }

      } catch (err: any) {
        console.error('Error fetching daily log:', err);
        if (err.code === 'PGRST116') {
          setError('Daily log not found or you do not have permission to view it');
        } else if (err.message?.includes('permission')) {
          setError('You do not have permission to view this daily log');
        } else {
          setError(err.message || 'Failed to load daily log. Please try again.');
        }
      } finally {
        setIsLoading(false);
      }
    };

    fetchDailyLog();
  }, [logId, navigate, toast, user]);

  const normalizeLogType = (raw: unknown): LogType => {
    const s = String(raw || "").toLowerCase().trim();
    if (s === "subcon_log" || s === "subcon" || s === "sub-con") return "subcon_log";
    if (s === "client_log" || s === "client") return "client_log";
    return "general";
  };

  const canComment = () => {
    if (!user || !logDetail) return false;

    const logType = normalizeLogType(logDetail.log_type);

    // Client: Can comment on Client_Logs only
    if (user.role === "Client") {
      return logType === "client_log";
    }

    // Project Coordinator and Main-Contractor: Can comment on all logs
    if (user.role === "Project Coordinator" || user.role === "Main-Contractor") {
      return true;
    }

    // Sub-Contractor: Can comment on own SubCon_Logs
    if (user.role === "Sub-Contractor") {
      return logType === "subcon_log" && logDetail.user_id === user.id;
    }

    return false;
  };

  const canCreateFinalVersion = () => {
    if (!user || !logDetail) return false;

    // Only Project Coordinators can create Final versions
    if (user.role !== "Project Coordinator") return false;

    // Can only create Final from Working logs
    if (logDetail.is_final) return false;

    // Check if Final version already exists
    if (relatedLog && relatedLog.is_final) return false;

    return true;
  };

  const handleCreateFinalVersion = async () => {
    if (!logDetail || !user) return;

    setIsCreatingFinal(true);
    try {
      // Create Final log from Working log with curated content
      const finalLogData = {
        job_id: logDetail.job_id,
        user_id: user.id, // Project Coordinator creating the Final version
        date: logDetail.date,
        start_time: logDetail.start_time,
        end_time: logDetail.end_time,
        workers_on_site: logDetail.workers_on_site,
        weather_condition: logDetail.weather_condition,
        temperature: logDetail.temperature,
        humidity: logDetail.humidity,
        // Curate content for client-facing version
        summary: logDetail.summary || logDetail.work_done?.substring(0, 500),
        work_done: logDetail.work_done,
        // Exclude internal details like pending work and issues for client version
        work_pending: null,
        safety_incident: false, // Don't include safety incidents in client version
        safety_details: null,
        issues: [], // Don't include issues in client version
        status: 'pending',
        log_type: 'client_log', // Final versions are always client logs
        is_final: true,
        parent_log_id: logDetail.id, // Link to Working version
      };

      const { data: newFinalLog, error: createError } = await supabase
        .from('daily_logs')
        .insert([finalLogData])
        .select()
        .single();

      if (createError) throw createError;

      // Copy attachments to the Final version (optional - can be selective)
      if (attachments.length > 0) {
        const attachmentCopies = attachments.map(att => ({
          log_id: newFinalLog.id,
          file_url: att.file_url,
          file_name: att.file_name,
          file_description_id: att.file_description_id,
        }));

        const { error: attachError } = await supabase
          .from('log_attachments')
          .insert(attachmentCopies);

        if (attachError) {
          console.warn('Error copying attachments:', attachError);
          // Don't fail if attachments copy fails
        }
      }

      toast({
        title: "Final Version Created",
        description: "Client-facing version has been created successfully.",
      });

      // Navigate to the new Final log
      navigate(`/daily-logs/${newFinalLog.id}`);
    } catch (err: any) {
      console.error('Error creating final version:', err);
      toast({
        title: "Error",
        description: err.message || "Failed to create final version.",
        variant: "destructive",
      });
    } finally {
      setIsCreatingFinal(false);
      setShowCreateFinalModal(false);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !logId || !user) return;

    setIsSubmittingComment(true);
    try {
      const commentData = await supabaseUtils.createLogComment({
        log_id: logId,
        user_id: user.id,
        comment: newComment.trim(),
      });

      setComments((prev) => [commentData as any, ...prev]);
      setNewComment("");
      toast({ title: "Comment Added", description: "Your comment has been posted." });
    } catch (err: any) {
      console.error('Error submitting comment:', err);
      toast({
        title: "Error",
        description: err.message || "Failed to post comment.",
        variant: "destructive",
      });
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleEditDescription = (attachmentId: string, currentDescription: string) => {
    setEditingDescriptionId(attachmentId);
    setEditingDescriptionText(currentDescription);
  };

  const handleSaveDescription = async (attachmentId: string, fileDescriptionId: string | null) => {
    if (!user) return;

    setIsSavingDescription(true);
    try {
      let descId = fileDescriptionId;

      // If no description exists, create one
      if (!descId && editingDescriptionText.trim()) {
        const { data: newDesc, error: createError } = await supabase
          .from('file_descriptions')
          .insert({
            description: editingDescriptionText.trim(),
            category: 'photo',
            created_by: user.id
          })
          .select()
          .single();

        if (createError) throw createError;
        descId = newDesc.id;

        // Link the description to the attachment
        const { error: linkError } = await supabase
          .from('log_attachments')
          .update({ file_description_id: descId })
          .eq('id', attachmentId);

        if (linkError) throw linkError;
      } else if (descId && editingDescriptionText.trim()) {
        // Update existing description
        const { error: updateError } = await supabase
          .from('file_descriptions')
          .update({ description: editingDescriptionText.trim() })
          .eq('id', descId);

        if (updateError) throw updateError;
      }

      // Update local state
      setAttachments((prev) =>
        prev.map((att) =>
          att.id === attachmentId
            ? {
              ...att,
              file_description_id: descId,
              file_description: descId
                ? {
                  id: descId,
                  description: editingDescriptionText.trim(),
                  category: 'photo'
                }
                : null
            }
            : att
        )
      );

      setEditingDescriptionId(null);
      setEditingDescriptionText("");
      toast({ title: "Description Updated", description: "File description has been saved." });
    } catch (err: any) {
      console.error('Error saving description:', err);
      toast({
        title: "Error",
        description: err.message || "Failed to save description.",
        variant: "destructive",
      });
    } finally {
      setIsSavingDescription(false);
    }
  };

  const handleCancelEditDescription = () => {
    setEditingDescriptionId(null);
    setEditingDescriptionText("");
  };

  const getLogStatusBadge = (status: LogStatus) => {
    switch (status) {
      case "draft":
        return { variant: "outline" as const, label: "Draft", className: "bg-gray-100 text-gray-700" };
      case "pending":
        return { variant: "outline" as const, label: "Pending", className: "bg-yellow-100 text-yellow-800" };
      case "approved":
        return { variant: "outline" as const, label: "Approved", className: "bg-green-100 text-green-700" };
      case "rejected":
        return { variant: "outline" as const, label: "Rejected", className: "bg-red-100 text-red-700" };
      default:
        return { variant: "outline" as const, label: "Pending", className: "bg-gray-100 text-gray-700" };
    }
  };

  const getLogTypeBadge = (logType: LogType) => {
    if (logType === "subcon_log") return { className: "bg-blue-50 text-blue-700 border-blue-200", label: "Sub-Con Log" };
    if (logType === "client_log") return { className: "bg-purple-50 text-purple-700 border-purple-200", label: "Client Log" };
    return { className: "bg-gray-50 text-gray-700 border-gray-200", label: "General" };
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString();
  };

  const formatDateTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleString();
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in max-w-7xl mx-auto">
        <LoadingStates.Card />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <LoadingStates.Card />
          </div>
          <div>
            <LoadingStates.Card />
          </div>
        </div>
      </div>
    );
  }

  if (error || !logDetail) {
    return (
      <div className="space-y-6 animate-fade-in max-w-7xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={20} />
          </Button>
          <h1 className="text-2xl font-bold">Daily Log Details</h1>
        </div>

        <Card className="border-destructive/30">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center flex-shrink-0">
                <AlertTriangle size={24} className="text-destructive" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-destructive mb-2">
                  {error ? "Error Loading Daily Log" : "Daily Log Not Found"}
                </h3>
                <p className="text-foreground mb-4">
                  {error || "The daily log you're looking for could not be found or you don't have permission to view it."}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => navigate(-1)}
                  >
                    <ArrowLeft size={16} className="mr-2" />
                    Go Back
                  </Button>
                  <Button
                    variant="default"
                    onClick={() => navigate('/daily-logs')}
                  >
                    View All Logs
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Possible Reasons</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground">
              <li>The daily log may have been deleted</li>
              <li>You may not have permission to view this type of log based on your role</li>
              <li>The log ID in the URL may be incorrect</li>
              <li>There may be a temporary connection issue</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    );
  }

  const statusBadge = getLogStatusBadge(logDetail.status);
  const typeBadge = getLogTypeBadge(normalizeLogType(logDetail.log_type));

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={20} />
          </Button>
          <div>
            <div className="flex items-center gap-3 mb-1 flex-wrap">
              <h1 className="text-2xl font-bold text-foreground">
                Daily Log - {formatDate(logDetail.date)}
              </h1>
              <Badge variant={statusBadge.variant} className={cn("border", statusBadge.className)}>
                {statusBadge.label}
              </Badge>
              <Badge variant="outline" className={cn("border", typeBadge.className)}>
                {typeBadge.label}
              </Badge>
              {/* Version Label */}
              {logDetail.is_final ? (
                <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-300">
                  Final Version
                </Badge>
              ) : (
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-300">
                  Working Version
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground">{logDetail.job.title}</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          {canCreateFinalVersion() && (
            <Button
              variant="default"
              onClick={() => setShowCreateFinalModal(true)}
              disabled={isCreatingFinal}
            >
              <Copy size={16} className="mr-2" />
              Create Final Version
            </Button>
          )}
        </div>
      </div>

      {/* Related Log Link */}
      {relatedLog && (
        <Card className="border-info/30 bg-info/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-info/10 flex items-center justify-center">
                  <ExternalLink size={18} className="text-info" />
                </div>
                <div>
                  <p className="font-medium text-foreground">
                    {logDetail.is_final ? "Working Version Available" : "Final Version Available"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {logDetail.is_final
                      ? "View the internal working version of this log"
                      : "View the client-facing final version of this log"}
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/daily-logs/${relatedLog.id}`)}
              >
                <ExternalLink size={14} className="mr-2" />
                View {logDetail.is_final ? "Working" : "Final"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Scope of Work */}
          {(logDetail.scope_exterior || logDetail.scope_interior) && (
            <Card variant="default">
              <CardHeader>
                <CardTitle className="text-lg">Scope of Work</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {logDetail.scope_exterior && (
                  <div>
                    <h4 className="font-semibold text-sm text-muted-foreground mb-1">Exterior</h4>
                    <p className="text-foreground">{logDetail.scope_exterior}</p>
                    {logDetail.scope_exterior_other && (
                      <p className="text-sm text-muted-foreground mt-1">
                        <span className="font-medium">Other:</span> {logDetail.scope_exterior_other}
                      </p>
                    )}
                  </div>
                )}
                {logDetail.scope_exterior && logDetail.scope_interior && <Separator />}
                {logDetail.scope_interior && (
                  <div>
                    <h4 className="font-semibold text-sm text-muted-foreground mb-1">Interior</h4>
                    <p className="text-foreground">{logDetail.scope_interior}</p>
                    {logDetail.scope_interior_other && (
                      <p className="text-sm text-muted-foreground mt-1">
                        <span className="font-medium">Other:</span> {logDetail.scope_interior_other}
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
          {/* Summary */}
          {logDetail.summary && (
            <Card variant="elevated">
              <CardHeader>
                <CardTitle className="text-lg">Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                  {logDetail.summary}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Work Done */}
          {logDetail.work_done && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <CheckCircle size={18} className="text-success" />
                  Work Done
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                  {logDetail.work_done}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Work Pending */}
          {logDetail.work_pending && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Work Pending</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                  {logDetail.work_pending}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Issues */}
          {logDetail.issues && logDetail.issues.length > 0 && (
            <Card variant="warning">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <AlertTriangle size={18} className="text-warning" />
                  Issues Reported
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {logDetail.issues.map((issue: any, index: number) => (
                  <div
                    key={index}
                    className="flex items-start justify-between gap-4 p-3 rounded-lg bg-warning/5 border border-warning/20"
                  >
                    <div className="flex-1">
                      {issue.type && (
                        <Badge variant="outline" className="mb-2 border-warning/40 text-warning">
                          {issue.type}
                        </Badge>
                      )}
                      <p className="text-foreground">{issue.description || issue}</p>
                    </div>
                    {issue.resolved && (
                      <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                        Resolved
                      </Badge>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Safety Incident */}
          {logDetail.safety_incident && (
            <Card variant="warning">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <AlertTriangle size={18} className="text-destructive" />
                  Safety Incident
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                  {logDetail.safety_details || "Safety incident reported"}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Photos — Always visible */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <ImageIcon size={18} className="text-accent" />
                Photos {attachments.length > 0 && `(${attachments.length})`}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {attachments.length > 0 ? (
                <div className="space-y-4">
                  {/* Photo Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {attachments.map((attachment) => (
                      <div
                        key={attachment.id}
                        className="group relative aspect-square rounded-lg overflow-hidden border bg-muted cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all"
                        onClick={() => setPreviewUrl(attachment.file_url)}
                      >
                        <img
                          src={attachment.file_url}
                          alt={attachment.file_name || "Site photo"}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                        {/* Overlay on hover */}
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-end">
                          <div className="w-full p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            {attachment.file_name && (
                              <p className="text-xs text-white truncate font-medium">
                                {attachment.file_name}
                              </p>
                            )}
                            {attachment.file_description?.description && (
                              <p className="text-xs text-white/80 truncate">
                                {attachment.file_description.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Upload more */}
                  {user && (logDetail.user_id === user.id || user.role === 'Main-Contractor') && (
                    <div className="pt-2">
                      <label className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md border border-dashed border-border hover:bg-muted/50 cursor-pointer transition-colors">
                        <Upload size={16} className="text-muted-foreground" />
                        <span className="text-muted-foreground">
                          {isUploadingPhoto ? 'Uploading...' : 'Add more photos'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handlePhotoUpload}
                          disabled={isUploadingPhoto}
                          className="hidden"
                        />
                      </label>
                    </div>
                  )}
                </div>
              ) : (
                /* Empty state — upload area */
                <div className="flex flex-col items-center justify-center py-10">
                  {user && (logDetail.user_id === user.id || user.role === 'Main-Contractor') ? (
                    <label className="flex flex-col items-center justify-center w-full py-10 border-2 border-dashed border-border/60 rounded-xl hover:border-primary/40 hover:bg-muted/30 cursor-pointer transition-all group">
                      <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mb-3 group-hover:bg-primary/20 transition-colors">
                        <Upload size={24} className="text-primary/60 group-hover:text-primary transition-colors" />
                      </div>
                      <p className="text-sm font-medium text-foreground mb-1">
                        {isUploadingPhoto ? 'Uploading...' : 'Upload site photos'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Click to select photos or drag and drop
                      </p>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handlePhotoUpload}
                        disabled={isUploadingPhoto}
                        className="hidden"
                      />
                    </label>
                  ) : (
                    <div className="text-center py-6">
                      <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
                        <ImageIcon size={24} className="text-muted-foreground" />
                      </div>
                      <p className="text-sm text-muted-foreground">No photos uploaded for this log</p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Comments Section */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <MessageSquare size={18} />
                Comments ({comments.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Add Comment Form */}
              {canComment() && (
                <form onSubmit={handleSubmitComment} className="space-y-3">
                  <Textarea
                    placeholder="Add a comment..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    rows={3}
                    className="resize-none"
                  />
                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      size="sm"
                      disabled={!newComment.trim() || isSubmittingComment}
                    >
                      <Send size={14} className="mr-2" />
                      {isSubmittingComment ? "Posting..." : "Post Comment"}
                    </Button>
                  </div>
                </form>
              )}

              {!canComment() && (
                <div className="text-sm text-muted-foreground italic p-3 bg-muted/30 rounded-lg">
                  You don't have permission to comment on this log.
                </div>
              )}

              <Separator />

              {/* Comments List */}
              {comments.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No comments yet. Be the first to comment!
                </div>
              ) : (
                <div className="space-y-4">
                  {comments.map((comment) => (
                    <div key={comment.id} className="flex gap-3 p-3 rounded-lg bg-muted/30">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <User size={18} className="text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-foreground">{comment.user.name}</span>
                          <Badge variant="outline" className="text-xs">
                            {comment.user.role}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {formatDateTime(comment.created_at)}
                          </span>
                        </div>
                        <p className="text-foreground whitespace-pre-wrap break-words">
                          {comment.comment}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Log Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Log Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <User size={18} className="text-primary" />
                </div>
                <div>
                  <p className="font-medium">{logDetail.user.name}</p>
                  <p className="text-sm text-muted-foreground">{logDetail.user.role}</p>
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Calendar size={16} className="text-muted-foreground" />
                  <span className="text-sm">{formatDate(logDetail.date)}</span>
                </div>
                {(logDetail.start_time || logDetail.end_time) && (
                  <div className="flex items-center gap-3">
                    <Clock size={16} className="text-muted-foreground" />
                    <span className="text-sm">
                      {logDetail.start_time || "—"} - {logDetail.end_time || "—"}
                    </span>
                  </div>
                )}
                {logDetail.workers_on_site !== null && (
                  <div className="flex items-center gap-3">
                    <Users size={16} className="text-muted-foreground" />
                    <span className="text-sm">
                      {logDetail.workers_on_site} workers on site
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <MapPin size={16} className="text-muted-foreground" />
                  <span className="text-sm">{logDetail.job.client || "—"}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Weather */}
          {(logDetail.weather_condition || logDetail.temperature || logDetail.humidity) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Cloud size={18} className="text-info" />
                  Weather Conditions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {logDetail.weather_condition && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Condition</span>
                      <span className="font-medium">{logDetail.weather_condition}</span>
                    </div>
                  )}
                  {logDetail.temperature && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Temperature</span>
                      <span className="font-medium">{logDetail.temperature}</span>
                    </div>
                  )}
                  {logDetail.humidity && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Humidity</span>
                      <span className="font-medium">{logDetail.humidity}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Viewers */}
          {viewers.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users size={18} className="text-primary" />
                  Viewed By ({viewers.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {viewers.map((viewer) => (
                    <div key={viewer.id} className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <User size={14} className="text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{viewer.name}</p>
                        <p className="text-xs text-muted-foreground">{viewer.role}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Timestamps */}
          <Card>
            <CardContent className="p-4">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Created</span>
                  <span>{formatDateTime(logDetail.created_at)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Last Updated</span>
                  <span>{formatDateTime(logDetail.updated_at)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Photo Preview Modal */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewUrl(null)}
        >
          <div className="max-w-5xl w-full" onClick={(e) => e.stopPropagation()}>
            <div className="bg-card rounded-lg overflow-hidden border">
              <div className="p-3 border-b flex items-center justify-between">
                <span className="text-sm font-medium">Photo Preview</span>
                <Button variant="ghost" size="sm" onClick={() => setPreviewUrl(null)}>
                  <X size={18} />
                </Button>
              </div>
              <div className="bg-black flex items-center justify-center">
                <img src={previewUrl} alt="preview" className="max-h-[75vh] w-auto" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Final Version Confirmation Modal */}
      <AppModal
        open={showCreateFinalModal}
        onOpenChange={setShowCreateFinalModal}
        type="info"
        title="Create Final Version"
        description="This will create a client-facing version of this log with curated content. Internal details like pending work and issues will be excluded. Do you want to continue?"
        confirmLabel={isCreatingFinal ? "Creating..." : "Create Final Version"}
        cancelLabel="Cancel"
        onConfirm={handleCreateFinalVersion}
      />
    </div>
  );
}
