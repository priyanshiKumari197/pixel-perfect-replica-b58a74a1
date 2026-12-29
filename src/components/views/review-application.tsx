import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ScanText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuditTimeline } from "@/components/kyc/audit-timeline";
import { ChecksList } from "@/components/kyc/checks-list";
import { DecisionPanel, type ReviewInput } from "@/components/kyc/decision-panel";
import { DocumentImage } from "@/components/kyc/document-image";
import { PageHeader, Panel } from "@/components/kyc/panel";
import { ReadingProgress } from "@/components/kyc/reading-progress";
import { ConfidenceSplit, ExtractedFieldList } from "@/components/kyc/reading-results";
import { InlineError } from "@/components/kyc/states";
import { errorMessage } from "@/lib/error-message";
import { ACCOUNT_LABELS, DOCUMENT_LABELS, formatBytes, formatDate, formatDateTime } from "@/lib/kyc/labels";
import type { ApplicationDetail, KycDocument, OcrProgress } from "@/lib/kyc/types";

interface ReviewApplicationProps {
  application: ApplicationDetail;
  onReview: (input: ReviewInput) => Promise<void>;
  onReadAgain: (document: KycDocument, onProgress: (progress: OcrProgress) => void) => Promise<void>;
}

export function ReviewApplicationView({ application, onReview, onReadAgain }: ReviewApplicationProps) {
  const [version, setVersion] = useState<number | null>(null);
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const document = application.documents.find((item) => item.version === version) ?? application.documents[0];
  const ocr = document?.ocr;
  const isLatest = document === application.documents[0];

  const readAgain = async () => {
    if (!document) return;
    setError(null);
    setProgress({ stage: "checking", percent: 2 });
    try {
      await onReadAgain(document, setProgress);
    } catch (failure) {
      setError(errorMessage(failure, "This document couldn't be read again. Try once more."));
    } finally {
      setProgress(null);
    }
  };

  const details: [string, string][] = [
    ["Full name", application.fullName],
    ["Date of birth", formatDate(application.dateOfBirth)],
    ["Email", application.email],
    ["Phone", application.phone],
    ["Address", `${application.address}, ${application.city}`],
    ["Account", ACCOUNT_LABELS[application.accountType]],
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link to="/review" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Review desk
        </Link>
        <PageHeader
          title={application.fullName}
          description={
            <>
              <span className="font-mono">{application.reference}</span>, submitted {formatDate(application.submittedAt)}
              {application.isDemo && ", example record"}
            </>
          }
        />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[1.25fr_1fr]">
        <div className="min-w-0 space-y-6">
          {document && (
            <Panel
              title={DOCUMENT_LABELS[document.documentType]}
              description={`${document.fileName}, ${formatBytes(document.sizeBytes)}, added ${formatDateTime(document.createdAt)}`}
              action={
                application.documents.length > 1 && (
                  <div role="group" aria-label="Document version" className="flex gap-1.5">
                    {application.documents.map((item) => (
                      <Button key={item.id} size="sm" variant={item === document ? "secondary" : "ghost"} aria-pressed={item === document} onClick={() => setVersion(item.version)}>
                        Version {item.version}
                      </Button>
                    ))}
                  </div>
                )
              }
            >
              {document.url ? (
                <DocumentImage source={document.url} mimeType={document.mimeType} alt={`Document submitted by ${application.fullName}`} />
              ) : (
                <InlineError message="This document's file can't be opened right now." />
              )}
              {!isLatest && <p className="mt-3 text-sm text-muted-foreground">You're looking at an earlier version. Decide on the latest one.</p>}
            </Panel>
          )}
          <Panel title="Applicant details" description="As typed by the customer">
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {details.map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="break-words font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          <DecisionPanel application={application} onReview={onReview} />
          {document && (
            <Panel
              title="Extracted information"
              description={ocr ? `Read ${ocr.runBy === "reviewer" ? "again by a reviewer" : "when the customer submitted it"}` : "Nothing was read"}
              action={
                <Button size="sm" variant="outline" onClick={readAgain} disabled={progress !== null || !document.url}>
                  <ScanText aria-hidden="true" />
                  Read again
                </Button>
              }
            >
              <div className="space-y-5">
                {error && <InlineError message={error} />}
                {progress ? (
                  <ReadingProgress progress={progress} />
                ) : (
                  ocr && (
                    <>
                      <ExtractedFieldList fields={ocr.fields} expected={{ full_name: application.fullName, date_of_birth: application.dateOfBirth }} />
                      <ConfidenceSplit confidence={ocr.confidence} inspected={application.manuallyInspected && isLatest} />
                    </>
                  )
                )}
              </div>
            </Panel>
          )}
          {ocr && (
            <Panel title="Validation results" description="Comparisons only. None of these tests authenticity.">
              <ChecksList checks={ocr.checks} />
            </Panel>
          )}
          <Panel title="Audit history">
            <AuditTimeline events={application.timeline} />
          </Panel>
        </div>
      </div>
    </div>
  );
}
