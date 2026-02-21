import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  Save,
  ShieldAlert,
  HelpCircle,
  Upload,
  X,
  Image as ImageIcon,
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

  // Scope tracking - Updated for new scope structure
  const [exteriorScopes, setExteriorScopes] = useState<string[]>([]);
  const [interiorScopes, setInteriorScopes] = useState<string[]>([]);
  const [exteriorOther, setExteriorOther] = useState("");
  const [interiorOther, setInteriorOther] = useState("");

  // Photo upload
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoPreviewUrls, setPhotoPreviewUrls] = useState<string[]>([]);
  const [photoDescriptions, setPhotoDescriptions] = useState<string[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  useEffect(() => {
    if (!authReady) return;

    if (!jobId) {
      toast({
        title: "Job Required",
        description: "Please select a job to create a daily log.",
        variant: "destructive",
      });
      navigate("/daily-logs", { replace: true });
      return;
    }

    // Authorization Check
    const role = user?.role;
    const allowedRoles = ['Sub-Contractor', 'Project Coordinator'];

    if (!user || !role || !allowedRoles.includes(role)) {
      // DFD: Main-Contractor cannot create logs. Only SubCon and PC.
      toast({ title: "Unauthorized", description: "You do not have permission to create logs.", variant: "destructive" });
      navigate(`/jobs/${jobId}`, { replace: true }); // Redirect back
      return;
    }

    const fetchJob = async () => {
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
    if (!workDone.trim()) newErrors.workDone = "Update is required.";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateClientForm = () => {
    const newErrors: Record<string, string> = {};
    if (!date) newErrors.date = "Date is required";
    if (!summary.trim()) newErrors.summary = "Update is required.";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    // Limit to 10 photos total
    const remainingSlots = 10 - photos.length;
    const filesToAdd = files.slice(0, remainingSlots);

    setPhotos((prev) => [...prev, ...filesToAdd]);
    // Initialize empty descriptions for new photos
    setPhotoDescriptions((prev) => [...prev, ...filesToAdd.map(() => '')]);

    // Create preview URLs
    filesToAdd.forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreviewUrls((prev) => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
    setPhotoPreviewUrls((prev) => prev.filter((_, i) => i !== index));
    setPhotoDescriptions((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDescriptionChange = (index: number, description: string) => {
    setPhotoDescriptions((prev) => {
      const updated = [...prev];
      updated[index] = description;
      return updated;
    });
  };

  const uploadPhotosToStorage = async (logId: string): Promise<Array<{ url: string; fileName: string; description: string }>> => {
    if (photos.length === 0) return [];

    const uploadedFiles: Array<{ url: string; fileName: string; description: string }> = [];

    for (let i = 0; i < photos.length; i++) {
      const photo = photos[i];
      const fileExt = photo.name.split('.').pop();
      const fileName = `${logId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `daily-logs/${fileName}`;

      const { data, error } = await supabase.storage
        .from('attachments')
        .upload(filePath, photo, {
          cacheControl: '3600',
          upsert: false,
        });

      if (error) {
        console.error('Error uploading photo:', error);
        throw error;
      }

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('attachments')
        .getPublicUrl(filePath);

      uploadedFiles.push({
        url: publicUrl,
        fileName: photo.name,
        description: photoDescriptions[i] || ''
      });
    }

    return uploadedFiles;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobId) {
      toast({
        title: "Job Required",
        description: "Please select a job to create a daily log.",
        variant: "destructive",
      });
      navigate("/daily-logs", { replace: true });
      return;
    }

    if (!user) return;

    const role = user.role;
    let isValid = false;
    let payload: any = {};

    if (role === 'Sub-Contractor') {
      isValid = validateSubConForm();

      // Combine exterior and interior scopes with others
      const allScopes = [
        ...exteriorScopes,
        ...(exteriorOther ? [exteriorOther] : []),
        ...interiorScopes,
        ...(interiorOther ? [interiorOther] : [])
      ];

      payload = {
        job_id: jobId,
        user_id: user.id,
        date,
        log_type: 'subcon_log',
        work_done: workDone,
        work_pending: workPending,
        summary: workDone.substring(0, 200),
        status: 'pending',
        // Store scopes as JSON or text - adjust based on your schema
        scope_exterior: exteriorScopes.join(', '),
        scope_exterior_other: exteriorOther,
        scope_interior: interiorScopes.join(', '),
        scope_interior_other: interiorOther
      };

      // Add issues if provided
      if (issues.trim()) {
        payload.issues = [{ type: 'Issue', description: issues, resolved: false }];
      }
    } else if (role === 'Project Coordinator') {
      isValid = validateClientForm();

      // Combine exterior and interior scopes with others
      const allScopes = [
        ...exteriorScopes,
        ...(exteriorOther ? [exteriorOther] : []),
        ...interiorScopes,
        ...(interiorOther ? [interiorOther] : [])
      ];

      payload = {
        job_id: jobId,
        user_id: user.id,
        date,
        log_type: 'client_log',
        summary: summary,
        status: 'pending',
        scope_exterior: exteriorScopes.join(', '),
        scope_exterior_other: exteriorOther,
        scope_interior: interiorScopes.join(', '),
        scope_interior_other: interiorOther
      };

      // Add issues if provided
      if (issues.trim()) {
        payload.issues = [{ type: 'Issue', description: issues, resolved: false }];
      }
    }

    if (!isValid) return;

    setIsSubmitting(true);
    setUploadingPhotos(true);

    try {
      // 1. Create the daily log
      const { data: logData, error: logError } = await supabase
        .from('daily_logs')
        .insert(payload)
        .select()
        .single();

      if (logError) throw logError;

      const logId = logData.id;

      // 2. Upload photos to Supabase Storage
      let uploadedFiles: Array<{ url: string; fileName: string; description: string }> = [];
      if (photos.length > 0) {
        try {
          uploadedFiles = await uploadPhotosToStorage(logId);
        } catch (uploadError) {
          console.error('Photo upload error:', uploadError);
          toast({
            title: "Warning",
            description: "Log created but some photos failed to upload.",
            variant: "destructive",
          });
        }
      }

      // 3. Create file descriptions and store attachments
      if (uploadedFiles.length > 0) {
        for (const file of uploadedFiles) {
          try {
            // Create file description if description is provided
            let descriptionId = null;
            if (file.description.trim()) {
              const { data: descData, error: descError } = await supabase
                .from('file_descriptions')
                .insert({
                  description: file.description,
                  category: 'photo',
                  created_by: user.id
                })
                .select()
                .single();

              if (descError) {
                console.error('Description insert error:', descError);
              } else {
                descriptionId = descData.id;
              }
            }

            // Insert attachment with description reference
            const { error: attachmentError } = await supabase
              .from('log_attachments')
              .insert({
                log_id: logId,
                file_url: file.url,
                file_name: file.fileName,
                file_description_id: descriptionId
              });

            if (attachmentError) {
              console.error('Attachment insert error:', attachmentError);
            }
          } catch (err) {
            console.error('Error processing file:', err);
          }
        }
      }

      // 4. Update Job Metadata
      await supabase
        .from('jobs')
        .update({
          last_log_date: date,
        })
        .eq('id', jobId);

      toast({ title: "Log Created", description: "Daily log submitted successfully." });

      // 5. Redirect to daily logs timeline
      navigate(`/daily-logs?job=${encodeURIComponent(jobId)}`);
    } catch (err: any) {
      console.error(err);
      toast({
        title: "Error",
        description: err.message || "Failed to create log. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
      setUploadingPhotos(false);
    }
  };

  if (loading) return <LoadingStates.Form />;

  const isSubCon = user?.role === 'Sub-Contractor';
  const isCoordinator = user?.role === 'Project Coordinator';

  const exteriorScopeItems = [
    'Foundation Work',
    'Structure Work',
    'Framing Work',
    'Siding Work',
    'Plastering Work',
    'Facade Work',
    'Painting Work',
    'Landscaping Work',
    'Other',
  ];

  const interiorScopeItems = [
    'Site Protection',
    'Demolish Work',
    'Extension Work',
    'Partition Work',
    'Floor Finishes',
    'Wiring & Electrical',
    'Wall Finishes',
    'Ceiling Finishes',
    'Carpentry Work',
    'Aluminium & Glass',
    'Steel Work',
    'Plumbing',
    'Furnishing & Decoration',
    'Cleaning',
    'Other',
  ];

  const handleExteriorScopeToggle = (scope: string) => {
    setExteriorScopes(prev =>
      prev.includes(scope)
        ? prev.filter(s => s !== scope)
        : [...prev, scope]
    );
    // Clear the "Other" text field if unchecking "Other"
    if (scope === 'Other' && exteriorScopes.includes('Other')) {
      setExteriorOther('');
    }
  };

  const handleInteriorScopeToggle = (scope: string) => {
    setInteriorScopes(prev =>
      prev.includes(scope)
        ? prev.filter(s => s !== scope)
        : [...prev, scope]
    );
    // Clear the "Other" text field if unchecking "Other"
    if (scope === 'Other' && interiorScopes.includes('Other')) {
      setInteriorOther('');
    }
  };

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
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Project Information Card */}
        <Card>
          <CardHeader>
            <CardTitle>Project Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Project Name - Read Only */}
            <div className="space-y-2">
              <Label>Project Name</Label>
              <Input value={jobTitle} disabled className="bg-muted" />
            </div>

            {/* Date */}
            <div className="space-y-2">
              <Label>Date</Label>
              <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
              {errors.date && <p className="text-sm text-destructive">{errors.date}</p>}
            </div>

            {/* Exterior Work Scope */}
            <div className="space-y-3">
              <Label className="text-base font-semibold">Scope: EXTERIOR WORK</Label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-4">
                {exteriorScopeItems.map((item) => (
                  <div key={item} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id={`exterior-${item}`}
                      checked={exteriorScopes.includes(item)}
                      onChange={() => handleExteriorScopeToggle(item)}
                      className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    <Label
                      htmlFor={`exterior-${item}`}
                      className="text-sm font-normal cursor-pointer"
                    >
                      {item}
                    </Label>
                  </div>
                ))}
              </div>

              {/* Show text input when "Other" is checked */}
              {exteriorScopes.includes('Other') && (
                <div className="space-y-2 pl-4 pt-2">
                  <Label className="text-sm">Specify Other (Optional):</Label>
                  <Input
                    placeholder="e.g., Roofing, Waterproofing..."
                    value={exteriorOther}
                    onChange={(e) => setExteriorOther(e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Interior Work Scope */}
            <div className="space-y-3">
              <Label className="text-base font-semibold">Scope: INTERIOR WORK</Label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-4">
                {interiorScopeItems.map((item) => (
                  <div key={item} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id={`interior-${item}`}
                      checked={interiorScopes.includes(item)}
                      onChange={() => handleInteriorScopeToggle(item)}
                      className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    <Label
                      htmlFor={`interior-${item}`}
                      className="text-sm font-normal cursor-pointer"
                    >
                      {item}
                    </Label>
                  </div>
                ))}
              </div>

              {/* Show text input when "Other" is checked */}
              {interiorScopes.includes('Other') && (
                <div className="space-y-2 pl-4 pt-2">
                  <Label className="text-sm">Specify Other (Optional):</Label>
                  <Input
                    placeholder="e.g., HVAC, Fire Protection..."
                    value={interiorOther}
                    onChange={(e) => setInteriorOther(e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Update Field */}
            <div className="space-y-2">
              <Label>Update <span className="text-destructive">*</span></Label>
              <Textarea
                placeholder="Enter project update..."
                rows={4}
                value={isSubCon ? workDone : summary}
                onChange={e => isSubCon ? setWorkDone(e.target.value) : setSummary(e.target.value)}
                className={errors.workDone || errors.summary ? "border-destructive" : ""}
              />
              {(errors.workDone || errors.summary) && (
                <p className="text-sm text-destructive">{errors.workDone || errors.summary}</p>
              )}
            </div>

            {/* Issue Field */}
            <div className="space-y-2">
              <Label>Issue <span className="text-destructive">*</span></Label>
              <Textarea
                placeholder="Enter any issues or concerns..."
                rows={4}
                value={issues}
                onChange={e => setIssues(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Photo Upload Section */}
        <Card>
          <CardHeader>
            <CardTitle>Photos</CardTitle>
            <CardDescription>Upload photos from the site (optional, max 10)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="photo-upload">Upload Photos</Label>
              <div className="flex items-center gap-3">
                <Input
                  id="photo-upload"
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoSelect}
                  disabled={photos.length >= 10}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => document.getElementById('photo-upload')?.click()}
                  disabled={photos.length >= 10}
                >
                  <Upload className="w-4 h-4 mr-2" />
                  {photos.length >= 10 ? 'Maximum Reached' : 'Select Photos'}
                </Button>
                <span className="text-sm text-muted-foreground">
                  {photos.length} / 10 photos selected
                </span>
              </div>
            </div>

            {photoPreviewUrls.length > 0 && (
              <div className="grid grid-cols-1 gap-4">
                {photoPreviewUrls.map((url, index) => (
                  <div key={index} className="border rounded-lg p-4 space-y-3">
                    <div className="flex gap-4">
                      <div className="relative group flex-shrink-0">
                        <div className="w-32 h-32 rounded-lg overflow-hidden border bg-muted">
                          <img
                            src={url}
                            alt={`Preview ${index + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          className="absolute top-2 right-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => handleRemovePhoto(index)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <ImageIcon className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm font-medium truncate">
                            {photos[index]?.name}
                          </span>
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`photo-desc-${index}`} className="text-sm">
                            Description (optional)
                          </Label>
                          <Textarea
                            id={`photo-desc-${index}`}
                            placeholder="Describe what this photo shows..."
                            value={photoDescriptions[index] || ''}
                            onChange={(e) => handleDescriptionChange(index, e.target.value)}
                            rows={2}
                            className="resize-none text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3 sticky bottom-4">
          <Button type="button" variant="outline" onClick={() => setShowDiscardModal(true)}>Cancel</Button>
          <Button type="submit" variant="accent" disabled={isSubmitting || uploadingPhotos}>
            {uploadingPhotos ? (
              <>
                <Upload className="w-4 h-4 mr-2 animate-spin" />
                Uploading Photos...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" />
                {isSubCon ? "Submit Site Report" : "Publish Client Update"}
              </>
            )}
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
