import { HardHat } from "lucide-react";

interface AuthLayoutProps {
    children: React.ReactNode;
    title: string;
    subtitle?: string;
}

export function AuthLayout({ children, title, subtitle }: AuthLayoutProps) {
    return (
        <div className="min-h-screen flex">
            {/* Left side — Branding panel */}
            <div className="hidden lg:flex lg:w-1/2 gradient-hero relative overflow-hidden">
                <div className="absolute inset-0 opacity-10">
                    <div className="absolute top-20 left-20 w-72 h-72 bg-accent rounded-full blur-3xl" />
                    <div className="absolute bottom-20 right-20 w-96 h-96 bg-accent/50 rounded-full blur-3xl" />
                </div>

                <div className="relative z-10 flex flex-col justify-center p-12 xl:p-20">
                    {/* Logo */}
                    <div className="flex items-center gap-3 mb-10">
                        <div className="w-12 h-12 rounded-xl gradient-accent flex items-center justify-center shadow-lg">
                            <HardHat size={26} className="text-white" />
                        </div>
                        <span className="text-3xl font-bold text-white tracking-tight">RNEXPRO</span>
                    </div>

                    <h1 className="text-4xl xl:text-5xl font-bold text-white mb-4 leading-tight">
                        Construction Project Management,{" "}
                        <span className="text-gradient-accent" style={{ background: "linear-gradient(135deg, hsl(32 95% 65%) 0%, hsl(25 95% 70%) 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                            Simplified
                        </span>
                    </h1>
                    <p className="text-base text-white/75 max-w-md leading-relaxed">
                        Manage daily logs, track schedules, coordinate teams, and keep every project on time — from one powerful platform.
                    </p>

                    {/* Stats row */}
                    <div className="mt-12 grid grid-cols-3 gap-6">
                        {[
                            { value: "500+", label: "Active Projects" },
                            { value: "10k+", label: "Daily Logs" },
                            { value: "98%", label: "Satisfaction" },
                        ].map((stat) => (
                            <div key={stat.label} className="text-center">
                                <div className="text-3xl font-bold text-accent mb-1">{stat.value}</div>
                                <div className="text-xs text-white/60 uppercase tracking-widest">{stat.label}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Right side — Form panel */}
            <div className="flex-1 flex items-center justify-center p-6 lg:p-12 bg-background">
                <div className="w-full max-w-md">
                    {/* Mobile logo */}
                    <div className="lg:hidden flex items-center justify-center gap-3 mb-10">
                        <div className="w-10 h-10 rounded-xl gradient-accent flex items-center justify-center shadow">
                            <HardHat size={20} className="text-white" />
                        </div>
                        <span className="text-2xl font-bold text-foreground tracking-tight">RNEXPRO</span>
                    </div>

                    {/* Page heading */}
                    <div className="mb-8">
                        <h2 className="text-2xl font-bold text-foreground mb-1">{title}</h2>
                        {subtitle && (
                            <p className="text-sm text-muted-foreground">{subtitle}</p>
                        )}
                    </div>

                    {children}
                </div>
            </div>
        </div>
    );
}
