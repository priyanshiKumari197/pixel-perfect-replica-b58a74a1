import { Check, LoaderCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { STAGE_LABELS } from "@/lib/kyc/labels";
import type { OcrProgress, OcrStage } from "@/lib/kyc/types";
import { cn } from "@/lib/utils";

const STAGES: OcrStage[] = ["checking", "preparing", "reading", "extracting"];

export function ReadingProgress({ progress }: { progress: OcrProgress }) {
  const current = STAGES.indexOf(progress.stage);
  return (
    <div role="status">
      <Progress value={progress.percent} className="h-1.5" aria-label="Reading progress" />
      <ol className="mt-4 space-y-2.5">
        {STAGES.map((stage, i) => (
          <li key={stage} className={cn("flex items-center gap-2.5", i > current && "text-muted-foreground")}>
            <span className="grid size-5 place-items-center">
              {i < current ? (
                <Check className="size-4 text-success" aria-hidden="true" />
              ) : i === current ? (
                <LoaderCircle className="size-4 animate-spin text-primary" aria-hidden="true" />
              ) : (
                <span className="size-1.5 rounded-full bg-input" />
              )}
            </span>
            {STAGE_LABELS[stage]}
          </li>
        ))}
      </ol>
    </div>
  );
}
