import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    Briefcase,
    Calendar,
    MapPin,
    Building,
    User,
    Check,
    Users,
    Mail,
    Phone,
    Save,
    UploadCloud,
    ArrowLeft,
    Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { AppModal } from "@/components/shared/AppModal";
import { LoadingStates } from "@/components/shared/LoadingStates";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

// Component for Standard Inputs (Bordered, clean, like the image)
const StandardInput = ({ label, required, ...props }: any) => (
    <div className="space-y-2">
        <Label className="text-sm font-semibold text-foreground">
            {label} {required && <span className="text-destructive">*</span>}
        </Label>
        <Input
            {...props}
            className={cn(
                "h-10 rounded-md border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                props.className
            )}
        />
    </div>
);

const StandardSelect = ({ label, required, children, ...props }: any) => (
    <div className="space-y-2">
        <Label className="text-sm font-semibold text-foreground">
            {label} {required && <span className="text-destructive">*</span>}
        </Label>
        <Select {...props}>
            <SelectTrigger className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">
                <SelectValue placeholder="Select..." />
            </SelectTrigger>
            <SelectContent>
                {children}
            </SelectContent>
        </Select>
    </div>
);

export default function JobEditPage() {
    const navigate = useNavigate();
    const { jobId } = useParams<{ jobId: string }>();
    const { user, authReady } = useAuth();
    const [loading, setLoading] = useState(false);
    const [fetchLoading, setFetchLoading] = useState(true);
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [activeTab, setActiveTab] = useState<'job' | 'client' | 'project_in_charge'>('job');

    // Form State
    const [formData, setFormData] = useState({
        projectName: "",
        referenceNo: "",
        projectType: "",
        status: "New-project",
        contractPrice: "0.00",
        projectManager: "Wallmaster Digital",
        // Client Info
        clientName: "",
        clientIC: "",
        clientPhone: "",
        clientEmail: "",
        // Timeline & Site
        startDate: "",
        endDate: "",
        addressStreet: "",
        addressCity: "",
        addressPostcode: "",
        addressState: "",
        propertyType: "",
        squareMeters: "",
        specification: "",
    });

    const [accessList, setAccessList] = useState<any[]>([]);
    const [file, setFile] = useState<File | null>(null);
    const [existingFileUrl, setExistingFileUrl] = useState<string>("");

    // Fetch existing job data
    useEffect(() => {
        if (!authReady || !jobId) return;

        const fetchJobData = async () => {
            setFetchLoading(true);
            try {
                // Fetch job data
                const { data: jobData, error: jobError } = await supabase
                    .from('jobs')
                    .select('*')
                    .eq('id', jobId)
                    .single();

                if (jobError) throw jobError;
                if (!jobData) {
                    toast.error("Job not found");
                    navigate('/jobs');
                    return;
                }

                // Populate form with existing data
                setFormData({
                    projectName: jobData.title || "",
                    referenceNo: jobData.reference_no || "",
                    projectType: jobData.project_type || "",
                    status: jobData.status || "New-project",
                    contractPrice: jobData.contract_price?.toString() || "0.00",
                    projectManager: jobData.project_manager || "Wallmaster Digital",
                    clientName: jobData.client || "",
                    clientIC: jobData.client_ic || "",
                    clientPhone: jobData.client_phone || "",
                    clientEmail: jobData.client_email || "",
                    startDate: jobData.start_date || "",
                    endDate: jobData.end_date || "",
                    addressStreet: jobData.address_street || "",
                    addressCity: jobData.address_city || "",
                    addressPostcode: jobData.address_postcode || "",
                    addressState: jobData.address_state || "",
                    propertyType: jobData.property_type || "",
                    squareMeters: jobData.square_meters?.toString() || "",
                    specification: jobData.specification || "",
                });
                setExistingFileUrl(jobData.project_file_url || "");

                // Fetch users and current job members
                const [usersResult, membersResult] = await Promise.all([
                    supabase.from('users').select('*').order('name'),
                    supabase.from('job_members').select('user_id').eq('job_id', jobId)
                ]);

                if (usersResult.data) {
                    const memberIds = new Set(
                        (membersResult.data || []).map((m: any) => m.user_id)
                    );

                    // Fallback: if no job_members found, check access_control JSONB on the job
                    let accessControlIds = new Set<string>();
                    if (memberIds.size === 0 && jobData.access_control && Array.isArray(jobData.access_control)) {
                        jobData.access_control.forEach((entry: any) => {
                            if (entry.hasAccess) {
                                accessControlIds.add(entry.id);
                            }
                        });
                        console.log('No job_members found, falling back to access_control JSONB:', Array.from(accessControlIds));
                    }

                    const initialAccessList = usersResult.data.map(u => ({
                        id: u.id,
                        name: u.name,
                        role: u.role,
                        hasAccess: memberIds.has(u.id) || accessControlIds.has(u.id)
                    }));
                    setAccessList(initialAccessList);

                    console.log('Loaded access list:', initialAccessList.filter(u => u.hasAccess).map(u => ({ id: u.id, name: u.name })));
                }
            } catch (err: any) {
                console.error("Error fetching job:", err);
                toast.error("Failed to load job data");
                navigate('/jobs');
            } finally {
                setFetchLoading(false);
            }
        };

        fetchJobData();
    }, [authReady, jobId, navigate]);

    const handleAccessToggle = (id: string) => {
        setAccessList(prev => prev.map(item =>
            item.id === id ? { ...item, hasAccess: !item.hasAccess } : item
        ));
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
        }
    };

    const handleSubmit = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!jobId) return;
        setLoading(true);

        try {
            // 1. Validation
            if (!formData.projectName || !formData.clientName || !formData.addressCity || !formData.startDate || !formData.endDate) {
                toast.error("Please fill in all required fields: Project Name, Client Name, Location (City), Start Date, and End Date");
                setLoading(false);
                return;
            }

            // Validate end_date is after start_date
            if (formData.startDate && formData.endDate) {
                const startDate = new Date(formData.startDate);
                const endDate = new Date(formData.endDate);
                if (endDate <= startDate) {
                    toast.error("End date must be after start date");
                    setLoading(false);
                    return;
                }
            }

            let projectFileUrl = existingFileUrl;

            // 2. File Upload (if new file selected)
            if (file) {
                const fileExt = file.name.split('.').pop();
                const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;

                const { error: uploadError } = await supabase.storage
                    .from('project-files')
                    .upload(fileName, file);

                if (uploadError) {
                    console.error("File upload error:", uploadError);
                    toast.warning("Failed to upload file, but saving job changes...");
                } else {
                    const { data: { publicUrl } } = supabase.storage
                        .from('project-files')
                        .getPublicUrl(fileName);
                    projectFileUrl = publicUrl;
                }
            }

            // 3. Build access_control JSONB from the toggle list
            const accessControlJson = accessList.map(u => ({
                id: u.id,
                name: u.name,
                role: u.role,
                hasAccess: u.hasAccess
            }));

            // 4. Prepare Update Data
            const updatedJob = {
                title: formData.projectName,
                reference_no: formData.referenceNo,
                project_type: formData.projectType,
                status: formData.status,
                contract_price: parseFloat(formData.contractPrice) || 0,
                project_manager: formData.projectManager,

                // Timeline
                start_date: formData.startDate || null,
                end_date: formData.endDate || null,

                // Client
                client: formData.clientName,
                client_ic: formData.clientIC,
                client_phone: formData.clientPhone,
                client_email: formData.clientEmail,

                // Address
                address_street: formData.addressStreet,
                address_city: formData.addressCity,
                address_postcode: formData.addressPostcode,
                address_state: formData.addressState,
                location: `${formData.addressStreet || ''} ${formData.addressCity || ''} ${formData.addressState || ''}`.trim() || formData.addressCity,

                // Properties
                property_type: formData.propertyType,
                square_meters: parseFloat(formData.squareMeters) || 0,

                // Details
                specification: formData.specification,
                project_file_url: projectFileUrl,

                // Sync access_control JSONB column
                access_control: accessControlJson,
            };

            console.log("Updating Job Data:", updatedJob);

            // 5. Update the jobs table
            const { error } = await supabase
                .from('jobs')
                .update(updatedJob)
                .eq('id', jobId);

            if (error) {
                throw error;
            }

            // 6. Sync job_members table — this is the SOURCE OF TRUTH for RLS
            // Get current members from DB
            const { data: currentMembers, error: membersQueryError } = await supabase
                .from('job_members')
                .select('user_id')
                .eq('job_id', jobId);

            if (membersQueryError) {
                console.error('Error fetching current job members:', membersQueryError);
            }

            const currentMemberIds = new Set((currentMembers || []).map((m: any) => m.user_id));
            const selectedUsers = accessList.filter(u => u.hasAccess);
            const selectedUserIds = new Set(selectedUsers.map(u => u.id));

            console.log('Current job_members:', Array.from(currentMemberIds));
            console.log('Selected users with access:', selectedUsers.map(u => ({ id: u.id, name: u.name })));

            // Users to ADD (toggled ON but not in job_members yet)
            const usersToAdd = selectedUsers.filter(u => !currentMemberIds.has(u.id));
            // Users to REMOVE (in job_members but toggled OFF, excluding self to prevent self-lockout)
            const usersToRemove = Array.from(currentMemberIds).filter(
                id => !selectedUserIds.has(id as string) && id !== user?.id
            );

            console.log('Users to ADD to job_members:', usersToAdd.map(u => ({ id: u.id, name: u.name })));
            console.log('Users to REMOVE from job_members:', usersToRemove);

            let addedCount = 0;
            let removedCount = 0;

            // Add new members to job_members
            if (usersToAdd.length > 0) {
                const membersToInsert = usersToAdd.map(u => ({
                    job_id: jobId,
                    user_id: u.id,
                    role: u.role,
                    assigned_by: user?.id
                }));

                console.log('Inserting into job_members:', membersToInsert);

                const { error: addError, data: addData } = await supabase
                    .from('job_members')
                    .insert(membersToInsert)
                    .select();

                if (addError) {
                    console.error('Error adding job members:', addError);
                    toast.warning('Job updated, but some member additions may have failed.');
                } else {
                    addedCount = addData?.length || usersToAdd.length;
                    console.log('Successfully added job_members:', addData);
                }
            }

            // Remove old members from job_members
            if (usersToRemove.length > 0) {
                console.log('Deleting from job_members where user_id IN:', usersToRemove);

                const { error: removeError } = await supabase
                    .from('job_members')
                    .delete()
                    .eq('job_id', jobId)
                    .in('user_id', usersToRemove as string[]);

                if (removeError) {
                    console.error('Error removing job members:', removeError);
                    toast.warning('Job updated, but some member removals may have failed.');
                } else {
                    removedCount = usersToRemove.length;
                    console.log('Successfully removed job_members for users:', usersToRemove);
                }
            }

            // Log summary
            const totalWithAccess = selectedUsers.length;
            console.log(`✅ Job updated. Team access: ${totalWithAccess} members total (${addedCount} added, ${removedCount} removed)`);

            if (addedCount > 0 || removedCount > 0) {
                toast.success(`Team access updated: ${addedCount} added, ${removedCount} removed`);
            }

            setShowSuccessModal(true);

        } catch (error: any) {
            console.error("Update Error:", error);
            toast.error(`Failed to update job: ${error.message || 'Unknown error'}`);
        } finally {
            setLoading(false);
        }
    };

    if (fetchLoading) return <LoadingStates.Card />;

    return (
        <div className="max-w-6xl mx-auto pb-20 animate-fade-in space-y-6">
            {/* Top Bar */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={() => navigate(`/jobs/${jobId}`)}>
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">Edit Project</h1>
                </div>
                <div className="text-sm text-muted-foreground">
                    <span className="hover:text-primary cursor-pointer" onClick={() => navigate('/dashboard')}>Dashboard</span>
                    <span className="mx-2">/</span>
                    <span className="hover:text-primary cursor-pointer" onClick={() => navigate('/jobs')}>Jobs</span>
                    <span className="mx-2">/</span>
                    <span className="text-foreground font-medium">Edit Job</span>
                </div>
            </div>

            {/* Main Content Card */}
            <div className="bg-card rounded-lg border shadow-sm overflow-hidden">
                {/* Tabs Header */}
                <div className="flex border-b">
                    <button
                        onClick={() => setActiveTab('job')}
                        className={cn(
                            "px-6 py-4 text-sm font-medium transition-colors border-b-2",
                            activeTab === 'job'
                                ? "border-primary text-primary"
                                : "border-transparent text-muted-foreground hover:text-foreground"
                        )}
                    >
                        Job
                    </button>
                    <button
                        onClick={() => setActiveTab('client')}
                        className={cn(
                            "px-6 py-4 text-sm font-medium transition-colors border-b-2",
                            activeTab === 'client'
                                ? "border-primary text-primary"
                                : "border-transparent text-muted-foreground hover:text-foreground"
                        )}
                    >
                        Client
                    </button>
                    <button
                        onClick={() => setActiveTab('project_in_charge')}
                        className={cn(
                            "px-6 py-4 text-sm font-medium transition-colors border-b-2",
                            activeTab === 'project_in_charge'
                                ? "border-primary text-primary"
                                : "border-transparent text-muted-foreground hover:text-foreground"
                        )}
                    >
                        Project In Charge
                    </button>
                </div>

                {/* Content Area */}
                <div className="p-8 min-h-[500px]">
                    <form id="edit-job-form" onSubmit={handleSubmit}>

                        {/* Tab: JOB */}
                        {activeTab === 'job' && (
                            <div className="space-y-8 animate-in fade-in slide-in-from-left-4 duration-300">
                                {/* General Section */}
                                <section className="space-y-6">
                                    <h2 className="text-2xl font-normal text-foreground/90">General</h2>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                                        <StandardInput
                                            label="Project Name"
                                            required
                                            placeholder="EXP: HARMONY HEIGHTS"
                                            value={formData.projectName}
                                            onChange={(e: any) => setFormData({ ...formData, projectName: e.target.value })}
                                        />
                                        <StandardInput
                                            label="Project / Reference Number"
                                            required
                                            placeholder="EXP: 240201DJR3TGSU"
                                            value={formData.referenceNo}
                                            onChange={(e: any) => setFormData({ ...formData, referenceNo: e.target.value })}
                                        />
                                        <StandardInput
                                            label="Project Type"
                                            required
                                            placeholder="EXP: INTERIOR DESIGN"
                                            value={formData.projectType}
                                            onChange={(e: any) => setFormData({ ...formData, projectType: e.target.value })}
                                        />
                                        <StandardSelect
                                            label="Status"
                                            value={formData.status}
                                            onValueChange={(val: string) => setFormData({ ...formData, status: val })}
                                        >
                                            <SelectItem value="New-project">New-project</SelectItem>
                                            <SelectItem value="Ongoing">Ongoing</SelectItem>
                                            <SelectItem value="Pending">Pending</SelectItem>
                                            <SelectItem value="in-progress">In Progress</SelectItem>
                                            <SelectItem value="on-hold">On Hold</SelectItem>
                                            <SelectItem value="completed">Completed</SelectItem>
                                        </StandardSelect>

                                        <div className="md:col-span-1">
                                            <StandardInput
                                                label="Contract Price"
                                                type="number"
                                                placeholder="0.00"
                                                value={formData.contractPrice}
                                                onChange={(e: any) => setFormData({ ...formData, contractPrice: e.target.value })}
                                            />
                                        </div>
                                        <div className="md:col-span-1">
                                            <StandardSelect
                                                label="Project Managers"
                                                value={formData.projectManager}
                                                onValueChange={(val: string) => setFormData({ ...formData, projectManager: val })}
                                            >
                                                <SelectItem value="Wallmaster Digital">Wallmaster Digital</SelectItem>
                                                <SelectItem value="Other">Other</SelectItem>
                                            </StandardSelect>
                                        </div>
                                    </div>
                                </section>

                                <div className="h-px bg-border/40 my-8" />

                                {/* Timeline Section */}
                                <section className="space-y-6">
                                    <h2 className="text-2xl font-normal text-foreground/90">Project Timeline</h2>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                                        <StandardInput
                                            label="Start Date"
                                            required
                                            type="date"
                                            value={formData.startDate}
                                            onChange={(e: any) => setFormData({ ...formData, startDate: e.target.value })}
                                        />
                                        <StandardInput
                                            label="End Date"
                                            required
                                            type="date"
                                            value={formData.endDate}
                                            onChange={(e: any) => setFormData({ ...formData, endDate: e.target.value })}
                                        />
                                    </div>
                                </section>

                                <div className="h-px bg-border/40 my-8" />

                                {/* Project Site Section */}
                                <section className="space-y-6">
                                    <h2 className="text-2xl font-normal text-foreground/90">Project Site</h2>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                                        <div className="md:col-span-2">
                                            <StandardInput
                                                label="Street Address"
                                                placeholder="EXP: No.69, Jalan Ampang,Kampung Datuk Keramat"
                                                value={formData.addressStreet}
                                                onChange={(e: any) => setFormData({ ...formData, addressStreet: e.target.value })}
                                            />
                                        </div>
                                        <StandardInput
                                            label="City"
                                            required
                                            placeholder="EXP: SHAH ALAM"
                                            value={formData.addressCity}
                                            onChange={(e: any) => setFormData({ ...formData, addressCity: e.target.value })}
                                        />
                                        <StandardInput
                                            label="Postcode"
                                            placeholder="EXP: 40400"
                                            value={formData.addressPostcode}
                                            onChange={(e: any) => setFormData({ ...formData, addressPostcode: e.target.value })}
                                        />
                                        <StandardSelect
                                            label="State"
                                            required
                                            value={formData.addressState}
                                            onValueChange={(val: string) => setFormData({ ...formData, addressState: val })}
                                        >
                                            <SelectItem value="Johor">Johor</SelectItem>
                                            <SelectItem value="Kedah">Kedah</SelectItem>
                                            <SelectItem value="Kelantan">Kelantan</SelectItem>
                                            <SelectItem value="Melaka">Melaka</SelectItem>
                                            <SelectItem value="Negeri Sembilan">Negeri Sembilan</SelectItem>
                                            <SelectItem value="Pahang">Pahang</SelectItem>
                                            <SelectItem value="Perak">Perak</SelectItem>
                                            <SelectItem value="Perlis">Perlis</SelectItem>
                                            <SelectItem value="Pulau Pinang">Pulau Pinang</SelectItem>
                                            <SelectItem value="Sabah">Sabah</SelectItem>
                                            <SelectItem value="Sarawak">Sarawak</SelectItem>
                                            <SelectItem value="Selangor">Selangor</SelectItem>
                                            <SelectItem value="Terengganu">Terengganu</SelectItem>
                                            <SelectItem value="Kuala Lumpur">W.P. Kuala Lumpur</SelectItem>
                                            <SelectItem value="Labuan">W.P. Labuan</SelectItem>
                                            <SelectItem value="Putrajaya">W.P. Putrajaya</SelectItem>
                                        </StandardSelect>

                                        <StandardSelect
                                            label="Properties Type"
                                            value={formData.propertyType}
                                            onValueChange={(val: string) => setFormData({ ...formData, propertyType: val })}
                                        >
                                            <SelectItem value="Residential">Residential</SelectItem>
                                            <SelectItem value="Commercial">Commercial</SelectItem>
                                            <SelectItem value="Industrial">Industrial</SelectItem>
                                        </StandardSelect>
                                        <StandardInput
                                            label="Square Meters"
                                            type="number"
                                            placeholder="EXP: 1200"
                                            value={formData.squareMeters}
                                            onChange={(e: any) => setFormData({ ...formData, squareMeters: e.target.value })}
                                        />
                                    </div>
                                </section>

                                <div className="h-px bg-border/40 my-8" />

                                {/* Project Details Section */}
                                <section className="space-y-6">
                                    <h2 className="text-2xl font-normal text-foreground/90">Project Details</h2>
                                    <div className="space-y-6">
                                        <div className="space-y-2">
                                            <Label className="text-sm font-semibold text-foreground">Project Specification</Label>
                                            <Textarea
                                                className="min-h-[120px] rounded-md border-input bg-background"
                                                placeholder="Enter project specifications..."
                                                value={formData.specification}
                                                onChange={(e) => setFormData({ ...formData, specification: e.target.value })}
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <Label className="text-sm font-semibold text-foreground">Project File</Label>
                                            {existingFileUrl && !file && (
                                                <div className="flex items-center gap-2 p-3 border rounded-lg bg-muted/30 mb-2">
                                                    <Briefcase className="h-4 w-4 text-muted-foreground" />
                                                    <span className="text-sm text-muted-foreground truncate flex-1">Current file attached</span>
                                                    <a
                                                        href={existingFileUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-xs text-primary hover:underline"
                                                    >
                                                        View
                                                    </a>
                                                </div>
                                            )}
                                            <div className="border-2 border-dashed border-input rounded-lg p-6 flex flex-col items-center justify-center text-center hover:bg-muted/50 transition-colors cursor-pointer relative">
                                                <input
                                                    type="file"
                                                    onChange={handleFileChange}
                                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                                />
                                                <UploadCloud className="h-8 w-8 text-muted-foreground mb-2" />
                                                <span className="text-sm font-medium text-foreground">
                                                    {file ? file.name : "Click to upload or drag and drop (replaces existing file)"}
                                                </span>
                                                <span className="text-xs text-muted-foreground mt-1">PDF, DOC, JPG up to 10MB</span>
                                            </div>
                                        </div>
                                    </div>
                                </section>
                            </div>
                        )}

                        {/* Tab: CLIENT */}
                        {activeTab === 'client' && (
                            <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
                                <section className="space-y-6">
                                    <h2 className="text-2xl font-normal text-foreground/90">Client Details</h2>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                                        <StandardInput
                                            label="Client Name"
                                            required
                                            placeholder="e.g. Amirul Azraei"
                                            value={formData.clientName}
                                            onChange={(e: any) => setFormData({ ...formData, clientName: e.target.value })}
                                        />
                                        <StandardInput
                                            label="Reference / IC Number"
                                            required
                                            placeholder="900101-14-XXXX"
                                            value={formData.clientIC}
                                            onChange={(e: any) => setFormData({ ...formData, clientIC: e.target.value })}
                                        />
                                        <StandardInput
                                            label="Phone Number"
                                            placeholder="+60 12-345 6789"
                                            type="tel"
                                            value={formData.clientPhone}
                                            onChange={(e: any) => setFormData({ ...formData, clientPhone: e.target.value })}
                                        />
                                        <StandardInput
                                            label="Email"
                                            placeholder="client@example.com"
                                            type="email"
                                            value={formData.clientEmail}
                                            onChange={(e: any) => setFormData({ ...formData, clientEmail: e.target.value })}
                                        />
                                    </div>
                                </section>

                            </div>
                        )}

                        {/* Tab: PROJECT IN CHARGE */}
                        {activeTab === 'project_in_charge' && (
                            <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
                                <section className="space-y-6">
                                    <div className="flex justify-between items-center">
                                        <h2 className="text-2xl font-normal text-foreground/90">Project Team & Access</h2>
                                    </div>

                                    <div className="rounded-md border-0 space-y-1">
                                        <div className="grid grid-cols-12 px-4 py-3 text-xs font-semibold uppercase text-muted-foreground border-b border-border/50">
                                            <div className="col-span-8">User / Role</div>
                                            <div className="col-span-4 text-right">Job Viewing Access</div>
                                        </div>
                                        {accessList.length === 0 ? (
                                            <div className="py-8 text-center text-muted-foreground text-sm">Loading users...</div>
                                        ) : (
                                            accessList.map((accessUser) => (
                                                <div key={accessUser.id} className="grid grid-cols-12 items-center px-4 py-4 hover:bg-muted/30 transition-colors border-b border-border/40 last:border-0">
                                                    <div className="col-span-8 flex flex-col">
                                                        <span className="font-medium text-sm text-foreground">{accessUser.name}</span>
                                                        <span className="text-xs text-muted-foreground capitalize">{accessUser.role}</span>
                                                    </div>
                                                    <div className="col-span-4 flex items-center justify-end gap-3">
                                                        <span className={cn("text-xs font-medium transition-colors", accessUser.hasAccess ? "text-teal-600" : "text-muted-foreground/50")}>
                                                            {accessUser.hasAccess ? "Has Access" : "No Access"}
                                                        </span>
                                                        <Switch
                                                            checked={accessUser.hasAccess}
                                                            onCheckedChange={() => handleAccessToggle(accessUser.id)}
                                                            className="data-[state=checked]:bg-teal-600"
                                                        />
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </section>
                            </div>
                        )}
                    </form>
                </div>

                {/* Footer */}
                <div className="border-t p-6 bg-muted/5 flex justify-between">
                    <Button
                        variant="outline"
                        onClick={() => navigate(`/jobs/${jobId}`)}
                    >
                        <ArrowLeft className="h-4 w-4 mr-2" />
                        Cancel
                    </Button>
                    <Button
                        onClick={() => handleSubmit()}
                        size="lg"
                        className="bg-primary hover:bg-primary/90 text-primary-foreground min-w-[150px]"
                        disabled={loading}
                    >
                        {loading ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Saving...
                            </>
                        ) : (
                            <>
                                <Save className="h-4 w-4 mr-2" />
                                Save Changes
                            </>
                        )}
                    </Button>
                </div>
            </div>

            <AppModal
                open={showSuccessModal}
                onOpenChange={setShowSuccessModal}
                type="success"
                title="Job Updated Successfully"
                description={`Project "${formData.projectName}" has been updated.`}
                confirmLabel="View Job"
                onConfirm={() => navigate(`/jobs/${jobId}`)}
            />
        </div>
    );
}
