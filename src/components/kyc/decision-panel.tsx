import { useState } from "react";
import { Check, LoaderCircle, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/error-message";
import { formatDateTime } from "@/lib/kyc/labels";
import { reviewSchema } from "@/lib/kyc/schemas";
import type { ApplicationDetail, ReviewDecision } from "@/lib/kyc/types";
import { Panel } from "./panel";
import { InlineError } from "./states";
import { StatusBadge } from "./status-badge";

export type ReviewInput = { decision: ReviewDecision; note: string; inspected: boolean };

const COPY: Record<ReviewDecision, { title: string; text: string; note: string; button: string }> = {
  approve: { title: "Approve this application?", text: "The customer will see that they were approved.", note: "Note (optional)", button: "Approve" },
  reject: { title: "Reject this application?", text: "This ends the application. The customer will see your reason.", note: "Reason", button: "Reject" },
  request_resubmission: { title: "Ask for a new document?", text: "The customer can upload again. They will see your message.", note: "What should they fix?", button: "Send request" },
};

export function DecisionPanel({ application, onReview }: { application: ApplicationDetail; onReview: (input: ReviewInput) => Promise<void> }) {
  const [decision, setDecision] = useState<ReviewDecision>("approve");
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [inspected, setInspected] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask = (next: ReviewDecision) => {
    setDecision(next);
    setNote("");
    setInspected(false);
    setError(null);
    setOpen(true);
  };
  const save = async () => {
    const parsed = reviewSchema.safeParse({ applicationId: application.id, decision, note, inspected });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the form and try again.");
      return;
    }
    setSaving(true);
    try {
      await onReview({ decision, note: parsed.data.note, inspected });
      setOpen(false);
    } catch (failure) {
      setError(errorMessage(failure, "We couldn't save your decision. Try again."));
    } finally {
      setSaving(false);
    }
  };

  const copy = COPY[decision];
  return (
    <Panel title="Decision" action={<StatusBadge status={application.status} />}>
      {application.status === "pending" ? (
        <div className="grid gap-2.5 sm:grid-cols-3">
          <Button onClick={() => ask("approve")}>
            <Check aria-hidden="true" />
            Approve
          </Button>
          <Button variant="outline" onClick={() => ask("request_resubmission")}>
            <RotateCcw aria-hidden="true" />
            Request new
          </Button>
          <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => ask("reject")}>
            <X aria-hidden="true" />
            Reject
          </Button>
        </div>
      ) : (
        <div>
          <p className="text-muted-foreground">
            {application.status === "resubmission_requested" ? "Waiting for the customer to upload a new document." : "This application is closed."}
            {application.decidedAt && ` Decided ${formatDateTime(application.decidedAt)}.`}
          </p>
          {application.reviewNote && <p className="mt-3 rounded-md bg-muted px-3 py-2.5 text-sm">{application.reviewNote}</p>}
        </div>
      )}

      <Dialog open={open} onOpenChange={(next) => !saving && setOpen(next)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{copy.title}</DialogTitle>
            <DialogDescription>{copy.text}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {decision === "approve" && (
              <div className="flex items-start gap-3 rounded-md bg-muted p-3.5">
                <Checkbox id="inspected" className="mt-0.5" checked={inspected} onCheckedChange={(value) => setInspected(value === true)} />
                <Label htmlFor="inspected" className="leading-snug">
                  I looked at the document myself. The text reading alone is not a reason to approve.
                </Label>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="review-note">{copy.note}</Label>
              <Textarea id="review-note" value={note} maxLength={500} rows={3} onChange={(event) => setNote(event.target.value)} />
            </div>
            {error && <InlineError message={error} />}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button variant={decision === "reject" ? "destructive" : "default"} onClick={save} disabled={saving}>
              {saving && <LoaderCircle className="animate-spin" aria-hidden="true" />}
              {copy.button}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
