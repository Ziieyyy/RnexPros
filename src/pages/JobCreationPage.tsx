import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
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
    UploadCloud
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { AppModal } from "@/components/shared/AppModal";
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

// Access Row Component
const AccessRow = ({ name, role, hasAccess, onToggle }: { name: string, role: string, hasAccess: boolean, onToggle: () => void }) => (
    <div className="flex items-center justify-between py-4 border-b border-border/40 hover:bg-muted/30 px-2 transition-colors rounded-sm">
        <div className="flex flex-col">
            <span className="font-medium text-sm text-foreground">{name}</span>
            <span className="text-xs text-muted-foreground capitalize">{role}</span>
        </div>
        <div className="flex items-center gap-3">
            <span className={cn("text-xs font-medium", hasAccess ? "text-teal-600" : "text-muted-foreground")}>
                {hasAccess ? "Viewing Access" : "No Access"}
            </span>
            <Switch
                checked={hasAccess}
                onCheckedChange={onToggle}
                className="data-[state=checked]:bg-teal-600"
            />
        </div>
    </div>
);

export default function JobCreationPage() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [loading, setLoading] = useState(false);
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

    useEffect(() => {
        const fetchUsers = async () => {
            const { data, error } = await supabase
                .from('users')
                .select('*')
                .order('name');

            if (data) {
                // Initialize access list with all users, default access is false unless it's the current user maybe?
                // Request says "Display list of all possible users". 
                // We'll map them to the shape needed for AccessRow
                const initialAccessList = data.map(u => ({
                    id: u.id,
                    name: u.name,
                    role: u.role,
                    hasAccess: false // Default no access
                }));
                setAccessList(initialAccessList);
            }
        };
        fetchUsers();
    }, []);

    const handleAccessToggle = (id: string) => {
        setAccessList(prev => prev.map(item =>
            item.id === id ? { ...item, hasAccess: !item.hasAccess } : item
        ));
    };

    const [file, setFile] = useState<File | null>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
        }
    };

    const handleSubmit = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        setLoading(true);

        try {
            // 1. Validation - Requirements 5.1, 5.2
            if (!formData.projectName || !formData.clientName || !formData.addressCity || !formData.startDate || !formData.endDate) {
                toast.error("Please fill in all required fields: Project Name, Client Name, Location (City), Start Date, and End Date");
                setLoading(false);
                return;
            }

            // Validate end_date is after start_date - Requirements 5.2
            if (formData.startDate && formData.endDate) {
                const startDate = new Date(formData.startDate);
                const endDate = new Date(formData.endDate);
                if (endDate <= startDate) {
                    toast.error("End date must be after start date");
                    setLoading(false);
                    return;
                }
            }

            let projectFileUrl = "";

            // 2. File Upload (if exists)
            if (file) {
                const fileExt = file.name.split('.').pop();
                const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;

                // Ensure bucket exists or just try upload
                const { error: uploadError, data: uploadData } = await supabase.storage
                    .from('project-files') // Make sure this bucket exists in Supabase
                    .upload(fileName, file);

                if (uploadError) {
                    console.error("File upload error:", uploadError);
                    // Continue without file or throw? Let's warn but continue.
                    toast.warning("Failed to upload file, but creating job...");
                } else {
                    const { data: { publicUrl } } = supabase.storage
                        .from('project-files')
                        .getPublicUrl(fileName);
                    projectFileUrl = publicUrl;
                }
            }

            // 3. Prepare Data
            // Validate progress is 0-100 - Requirements 5.2
            const progress = 0; // Default progress for new jobs

            const newJob = {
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
                client: formData.clientName, // Main client field
                client_ic: formData.clientIC,
                client_phone: formData.clientPhone,
                client_email: formData.clientEmail,

                // Address
                address_street: formData.addressStreet,
                address_city: formData.addressCity,
                address_postcode: formData.addressPostcode,
                address_state: formData.addressState,
                location: `${formData.addressStreet || ''} ${formData.addressCity || ''} ${formData.addressState || ''}`.trim() || formData.addressCity, // Requirements 5.1 - location is required

                // Properties
                property_type: formData.propertyType,
                square_meters: parseFloat(formData.squareMeters) || 0,

                // Details
                specification: formData.specification,
                project_file_url: projectFileUrl,

                // Access control JSONB (synced with job_members)
                access_control: accessList.map(u => ({
                    id: u.id,
                    name: u.name,
                    role: u.role,
                    hasAccess: u.hasAccess
                })),

                // Defaults - Requirements 5.2
                progress: progress, // Must be 0-100
                team_size: 0,
                total_logs: 0
            };

            console.log("Submitting Job Data:", newJob);

            // 4. Insert into DB (trigger auto-assigns creator to job_members)
            const { data, error } = await supabase
                .from('jobs')
                .insert([newJob])
                .select();

            if (error) {
                throw error;
            }

            const createdJob = data?.[0];
            console.log("Job Created:", createdJob);

            // 5. Assign selected users to job_members table
            if (createdJob?.id) {
                const usersToAssign = accessList.filter(u => u.hasAccess && u.id !== user?.id);
                if (usersToAssign.length > 0) {
                    const membersToInsert = usersToAssign.map(u => ({
                        job_id: createdJob.id,
                        user_id: u.id,
                        role: u.role,
                        assigned_by: user?.id
                    }));

                    const { error: membersError } = await supabase
                        .from('job_members')
                        .insert(membersToInsert);

                    if (membersError) {
                        console.error('Error assigning job members:', membersError);
                        toast.warning('Job created, but some member assignments may have failed.');
                    }
                }
            }

            setShowSuccessModal(true);

        } catch (error: any) {
            console.error("Creation Error:", error);
            toast.error(`Failed to create job: ${error.message || 'Unknown error'}`);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-6xl mx-auto pb-20 animate-fade-in space-y-6">
            {/* Top Bar */}
            <div className="flex items-center justify-between">
                <h1 className="text-3xl font-bold tracking-tight text-foreground">Project</h1>
                <div className="text-sm text-muted-foreground">
                    <span className="hover:text-primary cursor-pointer" onClick={() => navigate('/dashboard')}>Dashboard</span>
                    <span className="mx-2">/</span>
                    <span className="text-foreground font-medium">Create Job</span>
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
                    <form id="create-job-form" onSubmit={handleSubmit}>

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
                                            <div className="border-2 border-dashed border-input rounded-lg p-6 flex flex-col items-center justify-center text-center hover:bg-muted/50 transition-colors cursor-pointer relative">
                                                <input
                                                    type="file"
                                                    onChange={handleFileChange}
                                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                                />
                                                <UploadCloud className="h-8 w-8 text-muted-foreground mb-2" />
                                                <span className="text-sm font-medium text-foreground">{file ? file.name : "Click to upload or drag and drop"}</span>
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
                                            accessList.map((user) => (
                                                <div key={user.id} className="grid grid-cols-12 items-center px-4 py-4 hover:bg-muted/30 transition-colors border-b border-border/40 last:border-0">
                                                    <div className="col-span-8 flex flex-col">
                                                        <span className="font-medium text-sm text-foreground">{user.name}</span>
                                                        <span className="text-xs text-muted-foreground capitalize">{user.role}</span>
                                                    </div>
                                                    <div className="col-span-4 flex items-center justify-end gap-3">
                                                        <span className={cn("text-xs font-medium transition-colors", user.hasAccess ? "text-teal-600" : "text-muted-foreground/50")}>
                                                            {user.hasAccess ? "Top Access" : "No Access"}
                                                        </span>
                                                        <Switch
                                                            checked={user.hasAccess}
                                                            onCheckedChange={() => handleAccessToggle(user.id)}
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

                {/* Footer attached to card or sticky at bottom of page? Image implied card content. 
                    I'll add a footer bar inside the card. */}
                <div className="border-t p-6 bg-muted/5 flex justify-end">
                    <Button
                        onClick={() => handleSubmit()}
                        size="lg"
                        className="bg-primary hover:bg-primary/90 text-primary-foreground min-w-[150px]"
                        disabled={loading}
                    >
                        {loading ? "Saving..." : "Create Job"}
                    </Button>
                </div>
            </div>

            <AppModal
                open={showSuccessModal}
                onOpenChange={setShowSuccessModal}
                type="success"
                title="Job Created Successfully"
                description={`Project "${formData.projectName}" has been initiated.`}
                confirmLabel="View Jobs"
                onConfirm={() => navigate('/jobs')}
            />
        </div>
    );
}