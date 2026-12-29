import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import type { ValidationCheck } from "@/lib/kyc/types";

const ICONS = {
  pass: { Icon: CheckCircle2, label: "Passed", className: "text-success" },
  warn: { Icon: AlertTriangle, label: "Needs a look", className: "text-warning" },
  fail: { Icon: XCircle, label: "Problem", className: "text-destructive" },
};

export function ChecksList({ checks }: { checks: ValidationCheck[] }) {
  return (
    <ul className="space-y-3.5">
      {checks.map((check) => {
        const { Icon, label, className } = ICONS[check.result];
        return (
          <li key={check.key} className="flex gap-3">
            <Icon className={`mt-0.5 size-[18px] shrink-0 ${className}`} aria-label={label} />
            <div className="min-w-0">
              <p className="font-medium leading-snug">{check.label}</p>
              <p className="text-sm text-muted-foreground">{check.detail}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
