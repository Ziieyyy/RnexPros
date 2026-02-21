import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff, AlertCircle, HardHat, UserX } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/lib/supabase";
import { getRoleHomeRoute } from "@/lib/roleRedirect";
import type { UserProfile } from "@/contexts/AuthContext";

export default function LoginPage() {
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({ email: "", password: "", rememberMe: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loginError, setLoginError] = useState<string | null>(null);
  // Separate state for the "no account" case — rendered with a distinct UI
  const [noAccountError, setNoAccountError] = useState(false);

  // ── Validation ────────────────────────────────────────────────────
  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.email) {
      newErrors.email = "Email is required";
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = "Please enter a valid email";
    }
    if (!formData.password) {
      newErrors.password = "Password is required";
    } else if (formData.password.length < 6) {
      newErrors.password = "Password must be at least 6 characters";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // ── Submit ────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm() || loading) return;

    setLoading(true);
    setLoginError(null);
    setNoAccountError(false);

    try {
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Login request timed out. Please check your network.")), 60000)
      );

      // 1. Authenticate with Supabase Auth
      const { data, error } = await Promise.race([
        supabase.auth.signInWithPassword({
          email: formData.email,
          password: formData.password,
        }),
        timeoutPromise,
      ]) as Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>;

      if (error) {
        if (error.message.includes("Email not confirmed")) {
          setLoginError("Please verify your email address before logging in. Check your inbox for the verification link.");
        } else if (error.message.includes("Invalid login credentials")) {
          setLoginError("Invalid email or password. Please try again.");
        } else {
          setLoginError(error.message || "Invalid credentials.");
        }
        return;
      }

      if (!data?.session?.user) {
        setLoginError("Authentication failed. Please try again.");
        return;
      }

      // 2. Check that this user exists in public.users (admin-provisioned accounts only)
      const { data: profile, error: profileError } = await supabase
        .from("users")
        .select("role")
        .eq("id", data.session.user.id)
        .maybeSingle(); // null = not found (no error thrown)

      if (profileError) {
        // DB error — sign out and surface it
        await supabase.auth.signOut();
        setLoginError("Unable to verify your account. Please try again or contact your administrator.");
        return;
      }

      if (!profile) {
        // Auth succeeded but no public.users row → account not provisioned
        await supabase.auth.signOut();
        setNoAccountError(true);   // ← triggers the special banner below
        return;
      }

      // 3. Role-based redirect
      const userRole = profile.role as UserProfile["role"];
      const destination = getRoleHomeRoute(userRole);
      navigate(destination, { replace: true });

    } catch (err: any) {
      setLoginError(err.message || "An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };


  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your RNEXPRO account to continue"
    >
      {/* ── No-account exception banner ───────────────────────────────── */}
      {noAccountError && (
        <div className="mb-6 rounded-xl border border-warning/40 bg-warning/10 p-4">
          <div className="flex items-start gap-3">
            <UserX size={20} className="flex-shrink-0 text-warning mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-warning mb-0.5">
                Account not found in the system
              </p>
              <p className="text-xs text-warning/80 leading-relaxed">
                Your login credentials are valid, but you have not been granted
                access to RNEXPRO yet.{" "}
                <span className="font-medium">
                  Please contact your administrator to have your account set up.
                </span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Generic error banner ─────────────────────────────────────── */}
      {loginError && (
        <div className="flex items-start gap-3 bg-destructive/10 border border-destructive/30 rounded-lg p-4 mb-6">
          <AlertCircle size={16} className="flex-shrink-0 text-destructive mt-0.5" />
          <p className="text-sm text-destructive">{loginError}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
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
            value={formData.email}
            onChange={(e) => {
              setFormData((f) => ({ ...f, email: e.target.value }));
              if (errors.email) setErrors((err) => ({ ...err, email: "" }));
            }}
            error={!!errors.email}
            autoComplete="email"
            autoFocus
          />
          {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
        </div>

        {/* Password */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">
              Password <span className="text-destructive">*</span>
            </Label>
            <Link
              to="/forgot-password"
              className="text-xs text-accent hover:text-accent/80 transition-colors font-medium"
              tabIndex={-1}
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              icon={<Lock size={15} />}
              value={formData.password}
              onChange={(e) => {
                setFormData((f) => ({ ...f, password: e.target.value }));
                if (errors.password) setErrors((err) => ({ ...err, password: "" }));
              }}
              error={!!errors.password}
              autoComplete="current-password"
            />
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
        </div>

        {/* Remember me */}
        <div className="flex items-center gap-2 pt-1">
          <Checkbox
            id="remember"
            checked={formData.rememberMe}
            onCheckedChange={(checked) =>
              setFormData((f) => ({ ...f, rememberMe: checked as boolean }))
            }
          />
          <Label htmlFor="remember" className="text-sm font-normal cursor-pointer text-muted-foreground">
            Keep me signed in
          </Label>
        </div>

        {/* Submit */}
        <Button
          type="submit"
          variant="accent"
          size="xl"
          className="w-full mt-2"
          loading={loading}
        >
          {!loading && <HardHat size={17} />}
          Sign in
        </Button>

        {/* Admin note */}
        <p className="text-center text-xs text-muted-foreground pt-1">
          Access is provisioned by your administrator.
        </p>
      </form>
    </AuthLayout>
  );
}
