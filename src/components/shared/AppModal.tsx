import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CheckCircle, XCircle, AlertTriangle, Info, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

type ModalType = "success" | "error" | "warning" | "info" | "logout" | "confirm";

interface AppModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: ModalType;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
}

const modalConfig = {
  success: {
    icon: CheckCircle,
    iconColor: "text-success",
    iconBg: "bg-success/10",
  },
  error: {
    icon: XCircle,
    iconColor: "text-destructive",
    iconBg: "bg-destructive/10",
  },
  warning: {
    icon: AlertTriangle,
    iconColor: "text-warning",
    iconBg: "bg-warning/10",
  },
  info: {
    icon: Info,
    iconColor: "text-info",
    iconBg: "bg-info/10",
  },
  logout: {
    icon: LogOut,
    iconColor: "text-destructive",
    iconBg: "bg-destructive/10",
  },
  confirm: {
    icon: AlertTriangle,
    iconColor: "text-accent",
    iconBg: "bg-accent/10",
  },
};

export function AppModal({
  open,
  onOpenChange,
  type,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
}: AppModalProps) {
  const config = modalConfig[type];
  const Icon = config.icon;

  const handleConfirm = () => {
    onConfirm?.();
    onOpenChange(false);
  };

  const handleCancel = () => {
    onCancel?.();
    onOpenChange(false);
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="animate-scale-in">
        <AlertDialogHeader>
          <div className="flex items-start gap-4">
            <div
              className={cn(
                "w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0",
                config.iconBg
              )}
            >
              <Icon size={24} className={config.iconColor} />
            </div>
            <div className="flex-1 min-w-0">
              <AlertDialogTitle className="text-lg">{title}</AlertDialogTitle>
              <AlertDialogDescription className="mt-1">
                {description}
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-4">
          <AlertDialogCancel onClick={handleCancel}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            className={cn(
              type === "logout" || type === "error"
                ? "bg-destructive hover:bg-destructive/90"
                : type === "success"
                ? "bg-success hover:bg-success/90"
                : ""
            )}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
