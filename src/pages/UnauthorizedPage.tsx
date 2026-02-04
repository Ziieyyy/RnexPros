import { useNavigate } from "react-router-dom";
import { ShieldX, ArrowLeft, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function UnauthorizedPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="text-center max-w-md animate-fade-in">
        <div className="w-20 h-20 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto mb-8">
          <ShieldX size={40} className="text-destructive" />
        </div>

        <h1 className="text-6xl font-bold text-foreground mb-4">401</h1>
        <h2 className="text-2xl font-semibold text-foreground mb-2">
          Access Denied
        </h2>
        <p className="text-muted-foreground mb-8">
          You don't have permission to access this page. Please contact your
          administrator if you believe this is an error.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button variant="accent" onClick={() => navigate("/login")}>
            <LogIn size={18} />
            Sign In
          </Button>
          <Button variant="outline" onClick={() => navigate(-1)}>
            <ArrowLeft size={18} />
            Go Back
          </Button>
        </div>
      </div>
    </div>
  );
}
