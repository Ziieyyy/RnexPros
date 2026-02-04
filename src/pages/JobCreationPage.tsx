
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Briefcase, MapPin, Calendar, User, Building, Save, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AppModal } from "@/components/shared/AppModal";
import { supabase } from "@/lib/supabase";
import { supabaseUtils } from "@/lib/supabase-utils";
import { useAuth } from "@/contexts/AuthContext";

export default function JobCreationPage() {
    const navigate = useNavigate();
    const { user, session } = useAuth();
    const [loading, setLoading] = useState(false);
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [showCancelModal, setShowCancelModal] = useState(false);

    // Enhanced debug effect with connection testing
    useEffect(() => {
        console.log('Job Creation Page loaded');
        // Test Supabase connection when component mounts
        const testConnection = async () => {
            try {
                console.log('Testing Supabase connection...');
                const { data, error } = await supabase
                    .from('jobs')
                    .select('count')
                    .limit(1);

                if (error) {
                    console.log('❌ Supabase connection test failed:', error.message);
                } else {
                    console.log('✅ Supabase connection test passed');
                }
            } catch (error: any) {
                console.log('❌ Connection test error:', error.message);
                if (error.name === 'AbortError') {
                    console.log('⏰ TIMEOUT DETECTED - This is likely your issue');
                }
            }
        };

        testConnection();
    }, []);

    const [formData, setFormData] = useState({
        title: "",
        description: "",
        client: "",
        location: "",
        startDate: "",
        endDate: "",
    });

    const [errors, setErrors] = useState<Record<string, string>>({});

    const validateForm = () => {
        const newErrors: Record<string, string> = {};
        if (!formData.title.trim()) newErrors.title = "Title is required";
        if (!formData.client.trim()) newErrors.client = "Client is required";
        if (!formData.location.trim()) newErrors.location = "Location is required";
        if (!formData.startDate) newErrors.startDate = "Start date is required";
        if (!formData.endDate) newErrors.endDate = "End date is required";
        if (formData.startDate && formData.endDate && formData.startDate > formData.endDate) {
            newErrors.startDate = "Start date must be before end date";
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validateForm()) return;

        setLoading(true);
        // Track request timing
        const startTime = Date.now();

        try {
            // Check if user is authorized to create jobs (should be Main-Contractor)
            if (user?.role !== 'Main-Contractor') {
                throw new Error("Only Main-Contractors can create jobs");
            }

            console.log('Creating job with data:', {
                title: formData.title,
                description: formData.description,
                client: formData.client,
                location: formData.location,
                start_date: formData.startDate,
                end_date: formData.endDate
            });

            // Prepare job data
            const jobData = {
                title: formData.title,
                description: formData.description,
                client: formData.client,
                location: formData.location,
                start_date: formData.startDate,
                end_date: formData.endDate,
                status: 'pending',
                progress: 0,
                team_size: 0,
                total_logs: 0,
            };

            // Create the job using supabase utils with timeout monitoring
            console.log('Sending job creation request...');
            const createdJob = await supabaseUtils.createJob(jobData);

            const duration = Date.now() - startTime;
            console.log('Job created successfully:', createdJob);
            console.log('Request duration:', duration, 'ms');

            if (duration > 10000) {
                console.log('⚠️ WARNING: Request took longer than 10 seconds');
            }

            setShowSuccessModal(true);
        } catch (error: any) {
            console.error("Error creating job:", error);
            const duration = Date.now() - startTime;

            // Handle different types of errors with detailed information
            let errorMessage = "Failed to create job. Please try again.";

            if (error.name === 'AbortError' || error.message?.includes('aborted')) {
                errorMessage = `⏰ REQUEST TIMEOUT (${duration}ms): The request took too long. Try: 1) Check internet connection 2) Try different network 3) Check Supabase status`;
                console.log('⏰ TIMEOUT ERROR DETECTED - Duration:', duration, 'ms');
            } else if (error.message?.includes('Failed to fetch')) {
                errorMessage = "🌐 NETWORK ERROR: Please check your internet connection and try again.";
            } else if (error.message?.includes('permission')) {
                errorMessage = "🔐 ACCESS DENIED: Only Main-Contractors can create jobs.";
            } else if (error.message) {
                errorMessage = `❌ ERROR (${duration}ms): ${error.message}`;
            }

            // Show error with duration information
            alert(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleCancel = () => {
        if (Object.values(formData).some(value => value !== "")) {
            setShowCancelModal(true);
        } else {
            navigate(-1);
        }
    };

    const confirmCancel = () => {
        setShowCancelModal(false);
        navigate(-1);
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Page Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={handleCancel}>
                        <ArrowLeft size={20} />
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold text-foreground">Create New Job</h1>
                        <p className="text-muted-foreground">
                            Add a new construction project to your system
                        </p>
                    </div>
                </div>

                {/* Debug Button */}
                <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => {
                        console.log('Debug Info:', { user, session });
                        alert('Debug info logged to console');
                    }}>
                        Debug
                    </Button>
                    <Button variant="outline" size="sm" onClick={async () => {
                        // Test Supabase connection with detailed feedback
                        try {
                            console.log('Testing connection...');
                            const startTime = Date.now();
                            const { data, error } = await supabase
                                .from('jobs')
                                .select('count')
                                .limit(1);
                            const duration = Date.now() - startTime;

                            if (error) {
                                console.log('❌ Connection failed:', error.message);
                                console.log('⏱️ Duration:', duration, 'ms');
                                alert(`❌ Connection failed (${duration}ms): ${error.message}`);
                            } else {
                                console.log('✅ Connection successful');
                                console.log('⏱️ Duration:', duration, 'ms');
                                alert(`✅ Connected successfully (${duration}ms)`);
                            }
                        } catch (err: any) {
                            console.log('❌ Connection test error:', err.message);
                            console.log('Error name:', err.name);
                            if (err.name === 'AbortError') {
                                alert('⏰ TIMEOUT ERROR: Request aborted - this is your issue!');
                            } else {
                                alert(`❌ Connection test error: ${err.message}`);
                            }
                        }
                    }}>
                        Test Connection
                    </Button>
                    <Button variant="outline" size="sm" onClick={async () => {
                        // Quick database table check
                        try {
                            console.log('Checking database tables...');
                            // Test jobs table
                            const jobsTest = await supabase.from('jobs').select('count').limit(1);
                            console.log('Jobs table:', jobsTest.error || '✅ Accessible');

                            // Test users table
                            const usersTest = await supabase.from('users').select('count').limit(1);
                            console.log('Users table:', usersTest.error || '✅ Accessible');

                            // Test RLS policy
                            const policyTest = await supabase
                                .from('jobs')
                                .select('id')
                                .limit(1);
                            console.log('RLS Policy test:', policyTest.error || '✅ Working');

                            alert('✅ Database structure check complete - see console for details');
                        } catch (err: any) {
                            console.log('Database check error:', err.message);
                            alert(`❌ Database check failed: ${err.message}`);
                        }
                    }}>
                        Check Tables
                    </Button>
                </div>
            </div>

            {/* Check if user has permission */}
            {user?.role !== 'Main-Contractor' && (
                <Card className="bg-destructive/10 border-destructive">
                    <CardContent className="p-6 text-center">
                        <h3 className="text-lg font-medium text-destructive">Access Denied</h3>
                        <p className="text-destructive/80 mt-1">
                            Only Main-Contractors can create jobs.
                        </p>
                        <Button className="mt-4" onClick={() => navigate('/jobs')}>
                            Back to Jobs
                        </Button>
                    </CardContent>
                </Card>
            )}

            {user?.role === 'Main-Contractor' && (
                <form onSubmit={handleSubmit}>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Main Form */}
                        <div className="lg:col-span-2 space-y-6">
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-lg flex items-center gap-2">
                                        <Briefcase size={18} className="text-accent" /> Job Information
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="space-y-2">
                                        <Label>
                                            Job Title <span className="text-destructive">*</span>
                                        </Label>
                                        <Input
                                            placeholder="Enter job title"
                                            icon={<Briefcase size={16} />}
                                            value={formData.title}
                                            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                            error={!!errors.title}
                                        />
                                        {errors.title && (
                                            <p className="text-sm text-destructive">{errors.title}</p>
                                        )}
                                    </div>

                                    <div className="space-y-2">
                                        <Label>
                                            Client Name <span className="text-destructive">*</span>
                                        </Label>
                                        <Input
                                            placeholder="Enter client name"
                                            icon={<User size={16} />}
                                            value={formData.client}
                                            onChange={(e) => setFormData({ ...formData, client: e.target.value })}
                                            error={!!errors.client}
                                        />
                                        {errors.client && (
                                            <p className="text-sm text-destructive">{errors.client}</p>
                                        )}
                                    </div>

                                    <div className="space-y-2">
                                        <Label>
                                            Location <span className="text-destructive">*</span>
                                        </Label>
                                        <Input
                                            placeholder="Enter job location"
                                            icon={<MapPin size={16} />}
                                            value={formData.location}
                                            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                                            error={!!errors.location}
                                        />
                                        {errors.location && (
                                            <p className="text-sm text-destructive">{errors.location}</p>
                                        )}
                                    </div>

                                    <div className="space-y-2">
                                        <Label>Description</Label>
                                        <Textarea
                                            placeholder="Enter job description"
                                            value={formData.description}
                                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                            rows={4}
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-lg flex items-center gap-2">
                                        <Calendar size={18} className="text-info" /> Timeline
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label>
                                                Start Date <span className="text-destructive">*</span>
                                            </Label>
                                            <Input
                                                type="date"
                                                value={formData.startDate}
                                                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                                                error={!!errors.startDate}
                                            />
                                            {errors.startDate && (
                                                <p className="text-sm text-destructive">{errors.startDate}</p>
                                            )}
                                        </div>
                                        <div className="space-y-2">
                                            <Label>
                                                End Date <span className="text-destructive">*</span>
                                            </Label>
                                            <Input
                                                type="date"
                                                value={formData.endDate}
                                                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                                                error={!!errors.endDate}
                                            />
                                            {errors.endDate && (
                                                <p className="text-sm text-destructive">{errors.endDate}</p>
                                            )}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Sidebar */}
                        <div className="space-y-6">
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-lg">Actions</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <Button
                                        type="submit"
                                        variant="accent"
                                        size="lg"
                                        className="w-full"
                                        loading={loading}
                                        disabled={user?.role !== 'Main-Contractor' || loading}
                                    >
                                        <Save size={18} className="mr-2" />
                                        {loading ? 'Creating Job...' : 'Create Job'}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="lg"
                                        className="w-full"
                                        onClick={handleCancel}
                                    >
                                        Cancel
                                    </Button>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-lg flex items-center gap-2">
                                        <Building size={18} className="text-muted-foreground" /> Role Requirement
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <p className="text-sm text-muted-foreground">
                                        Only users with the <span className="font-medium text-accent">Main-Contractor</span> role can create jobs.
                                    </p>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </form>
            )}

            {/* Success Modal */}
            <AppModal
                open={showSuccessModal}
                onOpenChange={setShowSuccessModal}
                type="success"
                title="Job Created Successfully!"
                description="The new job has been created and added to your project list."
                confirmLabel="View Jobs"
                onConfirm={() => navigate('/jobs')}
            />

            {/* Cancel Confirmation Modal */}
            <AppModal
                open={showCancelModal}
                onOpenChange={setShowCancelModal}
                type="warning"
                title="Discard Changes?"
                description="Are you sure you want to leave? Your progress will be lost."
                confirmLabel="Discard"
                cancelLabel="Continue Editing"
                onConfirm={confirmCancel}
            />
        </div>
    );
}