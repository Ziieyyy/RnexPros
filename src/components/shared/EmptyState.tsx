import { FileText, Briefcase, ClipboardList, Bell, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type EmptyStateType = "jobs" | "logs" | "notifications" | "search" | "general";

interface EmptyStateProps {
  type?: EmptyStateType;
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

const emptyStateConfig = {
  jobs: {
    icon: Briefcase,
    title: "No jobs found",
    description: "Get started by creating your first job or adjust your filters.",
    actionLabel: "Create Job",
  },
  logs: {
    icon: ClipboardList,
    title: "No daily logs yet",
    description: "Start documenting your progress by adding a new daily log.",
    actionLabel: "Add Daily Log",
  },
  notifications: {
    icon: Bell,
    title: "All caught up!",
    description: "You have no new notifications at this time.",
    actionLabel: undefined,
  },
  search: {
    icon: Search,
    title: "No results found",
    description: "Try adjusting your search terms or filters.",
    actionLabel: "Clear Search",
  },
  general: {
    icon: FileText,
    title: "Nothing here yet",
    description: "This section is empty. Check back later or take action to add content.",
    actionLabel: undefined,
  },
};

export function EmptyState({
  type = "general",
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  const config = emptyStateConfig[type];
  const Icon = config.icon;

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center py-16 px-4 text-center",
        className
      )}
    >
      <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mb-6">
        <Icon size={36} className="text-muted-foreground" />
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-2">
        {title || config.title}
      </h3>
      <p className="text-muted-foreground max-w-sm mb-6">
        {description || config.description}
      </p>
      {(actionLabel || config.actionLabel) && onAction && (
        <Button variant="accent" onClick={onAction}>
          {actionLabel || config.actionLabel}
        </Button>
      )}
    </div>
  );
}
