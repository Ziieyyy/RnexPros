import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const navigate = useNavigate();
  const { user, authReady } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    rememberMe: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loginError, setLoginError] = useState<string | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    if (loading) return;

    setLoading(true);
    setLoginError(null);

    console.log("Login flow started");

    try {
      console.log("Calling supabase.auth.signInWithPassword...");

      // Create a timeout promise that rejects after 60 seconds (increased from 15s)
      const timeoutPromise = new Promise<{ data: any; error: any }>((_, reject) => {
        setTimeout(() => reject(new Error('Login request timed out. Please check your network connection.')), 60000);
      });

      // Race the actual login against the timeout
      const { error } = await Promise.race([
        supabase.auth.signInWithPassword({
          email: formData.email,
          password: formData.password,
        }),
        timeoutPromise
      ]) as any;

      console.log("Supabase call finished. Error:", error);

      if (error) {
        if (error.message.includes("Email not confirmed")) {
          setLoginError("Please verify your email address before logging in. Check your inbox for the verification link.");
        } else {
          setLoginError(error.message || "Invalid email or password");
        }
      } else {
        console.log("Login successful at Supabase level");
      }

      // On success, the onAuthStateChange listener in AuthContext will handle
      // setting the user and the useEffect below will navigate.
    } catch (error: any) {
      console.error("Login unexpected error:", error);
      setLoginError(error.message || "An unexpected error occurred. Please try again.");
    } finally {
      console.log("Login finally block reached. Resetting loading state.");
      setLoading(false);
    }
  };

  // Effect to handle navigation after login when user is set
  useEffect(() => {
    // Only redirect if auth is ready and user is logged in.
    if (authReady && user) {
      console.log('User authenticated, navigating to dashboard');
      navigate("/dashboard", { replace: true });
    }
  }, [user, authReady, navigate]);

  const handleDemoLogin = () => {
    setFormData({
      email: "demo@rnexpro.com",
      password: "password123",
      rememberMe: true,
    });
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your account to continue">
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Email */}
        <div className="space-y-2">
          <Label htmlFor="email">
            Email address <span className="text-destructive">*</span>
          </Label>
          <Input
            id="email"
            type="email"
            placeholder="Enter your email"
            icon={<Mail size={16} />}
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            error={!!errors.email}
          />
          {errors.email && (
            <p className="text-sm text-destructive">{errors.email}</p>
          )}
        </div>

        {/* Password */}
        <div className="space-y-2">
          <Label htmlFor="password">
            Password <span className="text-destructive">*</span>
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              icon={<Lock size={16} />}
              value={formData.password}
              onChange={(e) =>
                setFormData({ ...formData, password: e.target.value })
              }
              error={!!errors.password}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {errors.password && (
            <p className="text-sm text-destructive">{errors.password}</p>
          )}
        </div>

        {/* Remember me & Forgot password */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Checkbox
              id="remember"
              checked={formData.rememberMe}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, rememberMe: checked as boolean })
              }
            />
            <Label htmlFor="remember" className="text-sm font-normal cursor-pointer">
              Remember me
            </Label>
          </div>
          <Link
            to="/forgot-password"
            className="text-sm text-accent hover:text-accent/80 transition-colors"
          >
            Forgot password?
          </Link>
        </div>

        {/* Submit button */}
        <Button
          type="submit"
          variant="accent"
          size="xl"
          className="w-full"
          loading={loading}
        >
          Sign in
        </Button>

        {/* Demo login */}
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full"
          onClick={handleDemoLogin}
        >
          Use Demo Credentials
        </Button>

        {/* Register link */}
        <p className="text-center text-sm text-muted-foreground">
          Don't have an account?{" "}
          <Link
            to="/register"
            className="text-accent hover:text-accent/80 font-medium transition-colors"
          >
            Create account
          </Link>
        </p>
      </form>

      {/* Login Error Message */}
      {loginError && (
        <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 mt-6">
          <p className="text-destructive font-medium">{loginError}</p>
        </div>
      )}
    </AuthLayout>
  );
}
