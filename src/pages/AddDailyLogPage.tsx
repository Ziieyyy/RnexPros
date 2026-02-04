import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  Save,
  ShieldAlert,
  HelpCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppModal } from "@/components/shared/AppModal";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { LoadingStates } from "@/components/shared/LoadingStates";

export default function AddDailyLogPage() {
  const navigate = useNavigate();
  const { jobId } = useParams<{ jobId: string }>();
  const { user, authReady } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Job Details
  const [jobTitle, setJobTitle] = useState("");

  // Common Fields
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);

  // Sub-Contractor Fields
  const [workDone, setWorkDone] = useState("");
  const [workPending, setWorkPending] = useState("");
  const [issues, setIssues] = useState("");

  // Client Log Fields
  const [summary, setSummary] = useState("");
  const [progressStatus, setProgressStatus] = useState("On Track");

  useEffect(() => {
    if (!authReady) return;

    // Authorization Check
    const role = user?.role;
    const allowedRoles = ['Sub-Contractor', 'Project Coordinator'];

    if (!user || !role || !allowedRoles.includes(role)) {
      // DFD: Main-Contractor cannot create logs. Only SubCon and PC.
      toast({ title: "Unauthorized", description: "You do not have permission to create logs.", variant: "destructive" });
      navigate(`/jobs/${jobId || ''}`); // Redirect back
      return;
    }

    const fetchJob = async () => {
      if (!jobId) return;
      setLoading(true);
      try {
        const { data, error } = await supabase.from('jobs').select('title').eq('id', jobId).single();
        if (error) throw error;
        setJobTitle(data.title);
      } catch (err: any) {
        toast({ title: "Error", description: "Could not load job details.", variant: "destructive" });
        navigate('/jobs');
      } finally {
        setLoading(false);
      }
    };

    fetchJob();
  }, [authReady, user, jobId, navigate, toast]);

  const validateSubConForm = () => {
    const newErrors: Record<string, string> = {};
    if (!date) newErrors.date = "Date is required";
    if (!workDone.trim()) newErrors.workDone = "Work Done is required.";
    // Issues and Pending are optional but recommended.
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateClientForm = () => {
    const newErrors: Record<string, string> = {};
    if (!date) newErrors.date = "Date is required";
    if (!summary.trim()) newErrors.summary = "Summary is required.";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !jobId) return;

    const role = user.role;
    let isValid = false;
    let payload = {};

    if (role === 'Sub-Contractor') {
      isValid = validateSubConForm();
      payload = {
        job_id: jobId,
        user_id: user.id,
        date,
        log_type: 'subcon', // Strict DFD
        work_done: workDone,
        work_pending: workPending,
        issues: issues ? JSON.stringify([{ description: issues }]) : [], // Mapping single text to JSON for now, or use JSON if DB enforces it. Schema has issues JSONB. I'll stick to JSONB for issues? DFD says "issues (text)".
        // Wait, DFD says "issues (text)". My schema has issues JSONB. 
        // I will put it in 'summary' (as a backup) or work_done if needed, 
        // BUT I should strictly use specific columns if I added them. 
        // I added 'work_done' and 'work_pending' columns. I did NOT add 'issues' text col (schema has issues JSONB). 
        // I'll stick to putting issues in the issues JSONB array as a simple object.
        summary: `Work Done: ${workDone.substring(0, 50)}...`, // Auto-fill summary for fallback visibility
        status: 'pending'
      };
    } else if (role === 'Project Coordinator') {
      isValid = validateClientForm();
      payload = {
        job_id: jobId,
        user_id: user.id,
        date,
        log_type: 'client', // Strict DFD
        summary: summary,
        progress_status: progressStatus,
        status: 'approved' // Coordinators approve their own client logs? Or just created. DFD doesn't specify approval for Client Logs.
      };
    }

    if (!isValid) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('daily_logs').insert(payload);
      if (error) throw error;

      // Update Job Metadata if it's a Client Update
      if (role === 'Project Coordinator' && (payload as any).log_type === 'client') {
        // Update last_log_date on the job to reflect new activity
        await supabase
          .from('jobs')
          .update({
            last_log_date: date,
            // We can't easily atomic increment total_logs without a DB function, 
            // but updating the date is the most critical part for "new update" visibility.
          })
          .eq('id', jobId);
      }

      toast({ title: "Log Created", description: "Daily log submitted successfully." });
      navigate(`/jobs/${jobId}/logs`);
    } catch (err: any) {
      console.error(err);
      toast({ title: "Error", description: err.message || "Failed to create log. Please ensure database schema is updated.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return <LoadingStates.Form />;

  const isSubCon = user?.role === 'Sub-Contractor';
  const isCoordinator = user?.role === 'Project Coordinator';

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" size="icon" onClick={() => setShowDiscardModal(true)}>
          <ArrowLeft size={20} />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {isSubCon ? "New Site Report" : "New Client Update"}
          </h1>
          <p className="text-muted-foreground">
            {jobTitle} • {date}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Helper Banner */}
        <div className={`p-4 rounded-md border text-sm flex gap-3 ${isSubCon ? "bg-blue-50/50 border-blue-200 text-blue-800" : "bg-purple-50/50 border-purple-200 text-purple-800"}`}>
          {isSubCon ? <HelpCircle size={18} /> : <ShieldAlert size={18} />}
          <div>
            <p className="font-semibold">{isSubCon ? "Sub-Contractor Log" : "Client Facing Log"}</p>
            <p className="opacity-90">
              {isSubCon
                ? "This report describes raw site progress and issues. It is internal and will NOT be visible to the Client."
                : "This report is a curated summary for the Client. Ensure language is professional and status is accurate."}
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Log Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Date</Label>
                <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
                {errors.date && <p className="text-sm text-destructive">{errors.date}</p>}
              </div>
              {isCoordinator && (
                <div className="space-y-2">
                  <Label>Progress Status</Label>
                  <Select value={progressStatus} onValueChange={setProgressStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="On Track">On Track</SelectItem>
                      <SelectItem value="Delayed">Delayed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {isSubCon && (
          <Card>
            <CardHeader>
              <CardTitle>Site Progress</CardTitle>
              <CardDescription>Detailed breakdown of work performed today.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label>Work Done <span className="text-destructive">*</span></Label>
                <Textarea
                  placeholder="- Installed electrical wiring in Zone A&#10;- Completed plastering in Zone B"
                  value={workDone}
                  onChange={e => setWorkDone(e.target.value)}
                  rows={5}
                  className={errors.workDone ? "border-destructive" : ""}
                />
                {errors.workDone && <p className="text-sm text-destructive">{errors.workDone}</p>}
              </div>

              <div className="space-y-2">
                <Label>Work Pending / Next Steps</Label>
                <Textarea
                  placeholder="Pending final inspection for Zone A..."
                  value={workPending}
                  onChange={e => setWorkPending(e.target.value)}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label>Issues / Blockers</Label>
                <Textarea
                  placeholder="Material delivery delayed for Zone C..."
                  value={issues}
                  onChange={e => setIssues(e.target.value)}
                  rows={3}
                  className="border-orange-200 focus-visible:ring-orange-200"
                />
                <p className="text-xs text-muted-foreground">Mention any safety incidents or delays here.</p>
              </div>
            </CardContent>
          </Card>
        )}

        {isCoordinator && (
          <Card>
            <CardHeader>
              <CardTitle>Executive Summary</CardTitle>
              <CardDescription>High-level summary visible to the Client.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <Label>Summary <span className="text-destructive">*</span></Label>
                <Textarea
                  placeholder="The project is progressing according to schedule. Main structural work in Zone A is complete..."
                  value={summary}
                  onChange={e => setSummary(e.target.value)}
                  rows={6}
                  className={errors.summary ? "border-destructive" : ""}
                />
                {errors.summary && <p className="text-sm text-destructive">{errors.summary}</p>}
              </div>
            </CardContent>
          </Card>
        )}

        <div className="flex justify-end gap-3 sticky bottom-4">
          <Button type="button" variant="outline" onClick={() => setShowDiscardModal(true)}>Cancel</Button>
          <Button type="submit" variant="accent" loading={isSubmitting}>
            <Save className="w-4 h-4 mr-2" />
            {isSubCon ? "Submit Site Report" : "Publish Client Update"}
          </Button>
        </div>

      </form>

      <AppModal
        open={showDiscardModal}
        onOpenChange={setShowDiscardModal}
        type="warning"
        title="Discard Changes?"
        description="You have unsaved changes. Are you sure you want to leave?"
        confirmLabel="Discard"
        cancelLabel="Keep Editing"
        onConfirm={() => navigate(-1)}
      />
    </div>
  );
}
