import { useRef, useState, type DragEvent } from "react";
import { FileText, LoaderCircle, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDocumentReader } from "@/hooks/use-document-reader";
import { errorMessage } from "@/lib/error-message";
import { ACCEPTED_TYPES } from "@/lib/kyc/file-rules";
import { DOCUMENT_LABELS, FIELD_KEYS, formatBytes } from "@/lib/kyc/labels";
import { loadSample, type SampleDocument } from "@/lib/kyc/samples";
import type { DocumentType, FieldKey, OcrAnalysis } from "@/lib/kyc/types";
import { cn } from "@/lib/utils";
import { DocumentImage } from "./document-image";
import { ReadingProgress } from "./reading-progress";
import { ConfidenceSplit, ExtractedFieldList } from "./reading-results";
import { SamplePicker } from "./sample-picker";
import { InlineError } from "./states";

export interface DocumentSubmission {
  file: File;
  documentType: DocumentType;
  analysis: OcrAnalysis;
}

interface DocumentUploaderProps {
  applicant: Partial<Record<FieldKey, string>>;
  onSubmit: (submission: DocumentSubmission) => Promise<void>;
}

export function DocumentUploader({ applicant, onSubmit }: DocumentUploaderProps) {
  const reader = useDocumentReader();
  const input = useRef<HTMLInputElement>(null);
  const [documentType, setDocumentType] = useState<DocumentType>("identity_card");
  const [dragging, setDragging] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const start = (source: File | (() => Promise<File>)) => {
    setConfirmed(false);
    setSubmitError(null);
    void reader.read(source);
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) start(file);
  };
  const pickSample = (sample: SampleDocument) => {
    setDocumentType(sample.documentType);
    start(() => loadSample(sample));
  };
  const submit = async () => {
    if (!reader.file || !reader.analysis) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onSubmit({ file: reader.file, documentType, analysis: reader.analysis });
    } catch (error) {
      setSubmitError(errorMessage(error, "We couldn't submit your document. Try again."));
      setSubmitting(false);
    }
  };

  if (!reader.file && !reader.progress) {
    return (
      <div className="space-y-6">
        {reader.error && <InlineError message={reader.error} />}
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={drop}
          className={cn("flex flex-col items-center rounded-lg border border-dashed border-input bg-muted px-6 py-9 text-center transition-colors", dragging && "border-primary bg-primary-soft")}
        >
          <Upload className="size-7 text-primary" aria-hidden="true" />
          <p className="mt-3 font-medium">Drop a sample document here</p>
          <p className="mt-0.5 text-sm text-muted-foreground">PNG, JPG or PDF, up to 5 MB. Only the first page of a PDF is read.</p>
          <Button type="button" variant="outline" className="mt-4" onClick={() => input.current?.click()}>
            Choose a file
          </Button>
          <input
            ref={input}
            type="file"
            aria-label="Document file"
            accept={ACCEPTED_TYPES.join(",")}
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) start(file);
            }}
          />
        </div>
        <div>
          <h3 className="font-medium">Or use a fictional sample</h3>
          <SamplePicker className="mt-3" onPick={pickSample} {...(applicant.full_name ? { applicant: applicant.full_name } : {})} />
        </div>
      </div>
    );
  }

  const { file, analysis } = reader;
  const unread = analysis ? FIELD_KEYS.filter((key) => analysis.fields[key].value === null).length : 0;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="min-w-0 space-y-3">
        {file && <DocumentImage source={file} mimeType={/\.pdf$/i.test(file.name) ? "application/pdf" : file.type} alt="The document you chose" className="max-h-[420px]" />}
        <div className="flex items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2 text-sm">
            <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="truncate">{file?.name ?? "Opening the sample"}</span>
            {file && <span className="shrink-0 text-muted-foreground">{formatBytes(file.size)}</span>}
          </p>
          <Button type="button" variant="ghost" size="sm" onClick={reader.reset} disabled={submitting}>
            Choose another
          </Button>
        </div>
      </div>
      <div className="min-w-0 space-y-5">
        {reader.progress && <ReadingProgress progress={reader.progress} />}
        {reader.error && <InlineError message={reader.error} />}
        {analysis && (
          <>
            <ExtractedFieldList fields={analysis.fields} expected={applicant} />
            {unread > 0 && (
              <p className="rounded-md bg-warning-soft px-3 py-2.5 text-sm text-warning">
                {unread === 1 ? "One detail" : `${unread} details`} couldn't be read. A clearer image helps, or submit it and a reviewer will look.
              </p>
            )}
            <ConfidenceSplit confidence={analysis.confidence} inspected={false} />
            <div className="space-y-2">
              <Label htmlFor="document-type">Document type</Label>
              <Select value={documentType} onValueChange={(value) => setDocumentType(value as DocumentType)}>
                <SelectTrigger id="document-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(DOCUMENT_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-start gap-3">
              <Checkbox id="fictional" className="mt-0.5" checked={confirmed} onCheckedChange={(value) => setConfirmed(value === true)} />
              <Label htmlFor="fictional" className="leading-snug">
                This is a fictional sample, not anyone's real document.
              </Label>
            </div>
            {submitError && <InlineError message={submitError} />}
            <Button type="button" size="lg" className="w-full" disabled={!confirmed || submitting} onClick={submit}>
              {submitting && <LoaderCircle className="animate-spin" aria-hidden="true" />}
              {submitting ? "Submitting" : "Submit for review"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
