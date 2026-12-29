import { CheckCircle2, Clock, FileUp, RotateCcw, XCircle, type LucideIcon } from "lucide-react";
import { STATUS_LABELS } from "@/lib/kyc/labels";
import type { ApplicationStatus } from "@/lib/kyc/types";
import { cn } from "@/lib/utils";

const STYLES: Record<ApplicationStatus, { icon: LucideIcon; className: string }> = {
  draft: { icon: FileUp, className: "bg-secondary text-secondary-foreground" },
  pending: { icon: Clock, className: "bg-primary-soft text-primary" },
  approved: { icon: CheckCircle2, className: "bg-success-soft text-success" },
  rejected: { icon: XCircle, className: "bg-danger-soft text-destructive" },
  resubmission_requested: { icon: RotateCcw, className: "bg-warning-soft text-warning" },
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const { icon: Icon, className } = STYLES[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-medium", className)}>
      <Icon className="size-3.5" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}
