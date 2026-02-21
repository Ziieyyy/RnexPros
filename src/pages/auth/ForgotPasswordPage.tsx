import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, ArrowLeft, AlertCircle, CheckCircle } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";

export default function ForgotPasswordPage() {
    const [loading, setLoading] = useState(false);
    const [email, setEmail] = useState("");
    const [error, setError] = useState("");
    const [sent, setSent] = useState(false);

    const validate = () => {
        if (!email) {
            setError("Email is required");
            return false;
        }
        if (!/\S+@\S+\.\S+/.test(email)) {
            setError("Please enter a valid email");
            return false;
        }
        setError("");
        return true;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validate()) return;

        setLoading(true);
        setError("");

        try {
            const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: `${window.location.origin}/verify-email`,
            });

            if (resetError) {
                setError(resetError.message || "Failed to send reset email. Please try again.");
            } else {
                setSent(true);
            }
        } catch {
            setError("An unexpected error occurred. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout
            title="Reset your password"
            subtitle="Enter your email and we'll send you a reset link"
        >
            {sent ? (
                /* ── Success state ── */
                <div className="text-center py-6 space-y-6">
                    <div className="w-16 h-16 rounded-full bg-success/10 border border-success/20 flex items-center justify-center mx-auto">
                        <CheckCircle size={30} className="text-success" />
                    </div>
                    <div className="space-y-2">
                        <h3 className="font-semibold text-foreground text-lg">Check your inbox</h3>
                        <p className="text-sm text-muted-foreground">
                            A password reset link has been sent to{" "}
                            <span className="font-medium text-foreground">{email}</span>.
                            <br />
                            Check your spam folder if you don't see it.
                        </p>
                    </div>
                    <Link
                        to="/login"
                        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                        <ArrowLeft size={15} />
                        Back to login
                    </Link>
                </div>
            ) : (
                /* ── Form state ── */
                <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                    {/* Error banner */}
                    {error && (
                        <div className="flex items-start gap-3 bg-destructive/10 border border-destructive/30 rounded-lg p-4">
                            <AlertCircle size={15} className="flex-shrink-0 text-destructive mt-0.5" />
                            <p className="text-sm text-destructive">{error}</p>
                        </div>
                    )}

                    {/* Email */}
                    <div className="space-y-1.5">
                        <Label htmlFor="email">
                            Email address <span className="text-destructive">*</span>
                        </Label>
                        <Input
                            id="email"
                            type="email"
                            placeholder="you@company.com"
                            icon={<Mail size={15} />}
                            value={email}
                            onChange={(e) => {
                                setEmail(e.target.value);
                                if (error) setError("");
                            }}
                            error={!!error}
                            autoComplete="email"
                            autoFocus
                        />
                    </div>

                    {/* Submit */}
                    <Button
                        type="submit"
                        variant="accent"
                        size="xl"
                        className="w-full"
                        loading={loading}
                    >
                        Send reset link
                    </Button>

                    {/* Back to login */}
                    <Link
                        to="/login"
                        className="flex items-center justify-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors pt-1"
                    >
                        <ArrowLeft size={15} />
                        Back to login
                    </Link>
                </form>
            )}
        </AuthLayout>
    );
}
