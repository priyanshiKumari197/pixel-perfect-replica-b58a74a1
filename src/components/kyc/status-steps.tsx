import { Check } from "lucide-react";
import type { ApplicationStatus } from "@/lib/kyc/types";
import { cn } from "@/lib/utils";

const POSITION: Record<ApplicationStatus, number> = { draft: 1, resubmission_requested: 1, pending: 2, approved: 4, rejected: 4 };

export function StatusSteps({ status }: { status: ApplicationStatus }) {
  const steps = ["Details", "Document", "Review", status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : "Decision"];
  const current = POSITION[status];
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Application progress">
      {steps.map((step, i) => {
        const done = i < current;
        return (
          <li key={step} aria-current={i === current ? "step" : undefined} className="min-w-0">
            <span className={cn("block h-1.5 rounded-full", done ? "bg-primary" : i === current ? "bg-primary/45" : "bg-border")} />
            <span className={cn("mt-2 flex items-center gap-1 text-sm", i <= current ? "font-medium" : "text-muted-foreground")}>
              {done && <Check className="hidden size-3.5 text-primary sm:block" aria-label="Done" />}
              {step}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
