import { AuditTimeline } from "@/components/kyc/audit-timeline";
import { DocumentImage } from "@/components/kyc/document-image";
import { DocumentUploader, type DocumentSubmission } from "@/components/kyc/document-uploader";
import { PageHeader, Panel } from "@/components/kyc/panel";
import { ConfidenceSplit, ExtractedFieldList } from "@/components/kyc/reading-results";
import { StatusBadge } from "@/components/kyc/status-badge";
import { StatusSteps } from "@/components/kyc/status-steps";
import { ACCOUNT_LABELS, DOCUMENT_LABELS } from "@/lib/kyc/labels";
import type { ApplicationDetail, ApplicationStatus } from "@/lib/kyc/types";

const NEXT: Record<ApplicationStatus, string> = {
  draft: "Add a document to send your application for review.",
  pending: "A reviewer is looking at your application. There is nothing to do right now.",
  approved: "Your application was approved.",
  rejected: "Your application was not approved.",
  resubmission_requested: "The reviewer needs a new document from you.",
};

export function MyApplicationView({ application, onSubmit }: { application: ApplicationDetail; onSubmit: (submission: DocumentSubmission) => Promise<void> }) {
  const document = application.documents[0];
  const needsDocument = application.status === "draft" || application.status === "resubmission_requested";
  return (
    <div className="space-y-6">
      <PageHeader
        title={ACCOUNT_LABELS[application.accountType]}
        description={
          <>
            {application.fullName}, <span className="font-mono">{application.reference}</span>
          </>
        }
        action={<StatusBadge status={application.status} />}
      />
      <section className="rounded-lg border bg-card p-5 shadow-panel">
        <StatusSteps status={application.status} />
        <p className="mt-5 font-medium">{NEXT[application.status]}</p>
        {application.reviewNote && <p className="mt-2 rounded-md bg-muted px-3 py-2.5">{application.reviewNote}</p>}
      </section>

      {needsDocument && (
        <Panel title={document ? "Add a new document" : "Add your document"} description="It is read on this device first, so you can check the result before sending it.">
          <DocumentUploader applicant={{ full_name: application.fullName, date_of_birth: application.dateOfBirth }} onSubmit={onSubmit} />
        </Panel>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
        {document && (
          <Panel title={needsDocument ? "Previous document" : "Your document"} description={`${DOCUMENT_LABELS[document.documentType]}, ${document.fileName}`}>
            <div className="space-y-5">
              {document.url && <DocumentImage source={document.url} mimeType={document.mimeType} alt="The document you submitted" />}
              {document.ocr && (
                <>
                  <ExtractedFieldList fields={document.ocr.fields} />
                  <ConfidenceSplit confidence={document.ocr.confidence} inspected={application.manuallyInspected} />
                </>
              )}
            </div>
          </Panel>
        )}
        <Panel title="History" className={document ? "" : "lg:col-span-2"}>
          <AuditTimeline events={application.timeline} />
        </Panel>
      </div>
    </div>
  );
}
