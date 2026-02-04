import { ChevronRight, Home } from "lucide-react";
import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  items?: BreadcrumbItem[];
  className?: string;
}

const routeLabels: Record<string, string> = {
  dashboard: "Dashboard",
  jobs: "Jobs",
  "daily-logs": "Daily Logs",
  notifications: "Notifications",
  profile: "Profile",
  settings: "Settings",
  add: "Add New",
  view: "View",
  edit: "Edit",
};

export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  const location = useLocation();

  const [dynamicLabels, setDynamicLabels] = useState<Record<string, string>>({});

  useEffect(() => {
    const fetchDynamicLabels = async () => {
      const pathSegments = location.pathname.split("/").filter(Boolean);
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      const idsToFetch = pathSegments.filter(segment => uuidRegex.test(segment) && !dynamicLabels[segment]);

      if (idsToFetch.length > 0) {
        // Fetch jobs (we assume these UUIDs are likely job IDs for now)
        const { data } = await supabase
          .from('jobs')
          .select('id, title')
          .in('id', idsToFetch);

        if (data) {
          const newLabels: Record<string, string> = {};
          data.forEach(job => {
            newLabels[job.id] = job.title;
          });

          setDynamicLabels(prev => ({ ...prev, ...newLabels }));
        }
      }
    };

    fetchDynamicLabels();
  }, [location.pathname]); // Only re-run if path changes

  // Auto-generate breadcrumbs from path if not provided
  const generateBreadcrumbs = (): BreadcrumbItem[] => {
    const pathSegments = location.pathname.split("/").filter(Boolean);
    const breadcrumbs: BreadcrumbItem[] = [];

    let currentPath = "";
    pathSegments.forEach((segment, index) => {
      currentPath += `/${segment}`;
      const isLast = index === pathSegments.length - 1;

      // Check if it's a UUID and we have a dynamic label
      let label = dynamicLabels[segment] || routeLabels[segment] || segment;

      // Formatting: if it's still the raw segment (and not a UUID/dynamic label), format it nicely
      if (label === segment && !dynamicLabels[segment]) {
        if (!isNaN(Number(segment))) {
          label = `#${segment}`; // Numeric ID backup
        } else if (segment.length > 20) {
          // Fallback for UUIDs that hasn't loaded (or aren't jobs) - truncate
          label = `${segment.substring(0, 8)}...`;
        }
      }

      breadcrumbs.push({
        label: label.charAt(0).toUpperCase() + label.slice(1),
        href: isLast ? undefined : currentPath,
      });
    });

    return breadcrumbs;
  };

  const breadcrumbItems = items || generateBreadcrumbs();

  if (breadcrumbItems.length === 0) return null;

  return (
    <nav className={cn("flex items-center text-sm", className)} aria-label="Breadcrumb">
      <ol className="flex items-center gap-1.5">
        <li>
          <Link
            to="/dashboard"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <Home size={16} />
          </Link>
        </li>
        {breadcrumbItems.map((item, index) => (
          <li key={index} className="flex items-center gap-1.5">
            <ChevronRight size={14} className="text-muted-foreground" />
            {item.href ? (
              <Link
                to={item.href}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                {item.label}
              </Link>
            ) : (
              <span className="font-medium text-foreground">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
