import { CircleHelp, ScanText, ShieldQuestion, UserCheck } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { FIELD_KEYS, FIELD_LABELS, formatDate } from "@/lib/kyc/labels";
import type { ExtractedField, ExtractedFields, FieldKey, FieldState } from "@/lib/kyc/types";
import { cn } from "@/lib/utils";

const STATE_TEXT: Record<FieldState, { label: string; className: string }> = {
  read: { label: "Read", className: "text-success" },
  low_confidence: { label: "Check by eye", className: "text-warning" },
  unreadable: { label: "Unreadable", className: "text-destructive" },
  missing: { label: "Not found", className: "text-destructive" },
};

const show = (key: FieldKey, value: string) => (key === "date_of_birth" ? formatDate(value) : value);

function FieldValue({ name, field }: { name: FieldKey; field: ExtractedField }) {
  if (field.value === null) {
    return (
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <CircleHelp className="size-4" aria-hidden="true" />
        {field.state === "unreadable" ? "Label found, value can't be read" : "Not found on the document"}
      </span>
    );
  }
  return <span className={cn("break-words font-medium", name === "document_number" && "font-mono")}>{show(name, field.value)}</span>;
}

/** With `expected`, each value read sits beside the one the customer typed. */
export function ExtractedFieldList({ fields, expected }: { fields: ExtractedFields; expected?: Partial<Record<FieldKey, string>> }) {
  return (
    <dl className="divide-y">
      {FIELD_KEYS.map((key) => {
        const field = fields[key];
        const state = STATE_TEXT[field.state];
        const typed = expected?.[key];
        return (
          <div key={key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
            <dt className="text-sm text-muted-foreground">{FIELD_LABELS[key]}</dt>
            <dd className={cn("row-span-2 text-right text-sm font-medium", state.className)}>
              {state.label}
              {field.confidence !== null && <span className="block text-[13px] font-normal text-muted-foreground tabular-nums">{field.confidence}% sure</span>}
            </dd>
            <dd className="min-w-0">
              <FieldValue name={key} field={field} />
              {typed && <span className="mt-0.5 block text-sm text-muted-foreground">On the application: {show(key, typed)}</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/** Two separate answers to two separate questions, never merged into one score. */
export function ConfidenceSplit({ confidence, inspected }: { confidence: number; inspected: boolean }) {
  return (
    <div className="grid overflow-hidden rounded-md border sm:grid-cols-2">
      <div className="p-4">
        <p className="flex items-center gap-2 text-sm font-medium">
          <ScanText className="size-4 text-primary" aria-hidden="true" />
          Text reading confidence
        </p>
        <p className="mt-2 text-2xl font-semibold tabular-nums">{Math.round(confidence)}%</p>
        <Progress value={confidence} className="mt-2 h-1.5" aria-label="Text reading confidence" />
        <p className="mt-2 text-[13px] text-muted-foreground">How sure the reader is about the letters.</p>
      </div>
      <div className="border-t bg-muted p-4 sm:border-l sm:border-t-0">
        <p className="flex items-center gap-2 text-sm font-medium">
          {inspected ? <UserCheck className="size-4 text-success" aria-hidden="true" /> : <ShieldQuestion className="size-4 text-warning" aria-hidden="true" />}
          Document authenticity
        </p>
        <p className="mt-2 text-lg font-semibold">{inspected ? "Inspected by a reviewer" : "Not assessed"}</p>
        <p className="mt-2 text-[13px] text-muted-foreground">
          {inspected ? "A person looked at it. This is not a forensic or official check." : "Reading text can't show whether a document is genuine."}
        </p>
      </div>
    </div>
  );
}
