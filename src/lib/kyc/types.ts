export type ApplicationStatus = "draft" | "pending" | "approved" | "rejected" | "resubmission_requested";
export type DocumentType = "identity_card" | "passport" | "residence_permit";
export type AccountType = "everyday" | "savings" | "business";
export type FieldKey = "full_name" | "date_of_birth" | "document_number";
/** read: usable. low_confidence: found, but uncertain. unreadable: label found, value not. missing: nothing found. */
export type FieldState = "read" | "low_confidence" | "unreadable" | "missing";

export interface ExtractedField {
  value: string | null;
  confidence: number | null;
  state: FieldState;
}
export type ExtractedFields = Record<FieldKey, ExtractedField>;

export interface OcrLine {
  text: string;
  confidence: number;
}

export interface ImageQuality {
  width: number;
  height: number;
  sharpness: number;
  contrast: number;
  rotation: number;
}

export interface ValidationCheck {
  key: string;
  label: string;
  result: "pass" | "warn" | "fail";
  detail: string;
}

/** What the text reader produced. It says nothing about whether the document is genuine. */
export interface OcrAnalysis {
  confidence: number;
  fields: ExtractedFields;
  quality: ImageQuality;
  rawText: string;
}

export interface OcrResult extends OcrAnalysis {
  id: string;
  runBy: "customer" | "reviewer";
  checks: ValidationCheck[];
  createdAt: string;
}

export interface KycDocument {
  id: string;
  documentType: DocumentType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  version: number;
  createdAt: string;
  url: string | null;
  ocr: OcrResult | null;
}

export interface AuditEvent {
  id: string;
  actorRole: "customer" | "reviewer" | "system";
  actorLabel: string | null;
  action: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus | null;
  note: string | null;
  createdAt: string;
}

export interface ApplicationSummary {
  id: string;
  reference: string;
  fullName: string;
  email: string;
  accountType: AccountType;
  status: ApplicationStatus;
  isDemo: boolean;
  createdAt: string;
  submittedAt: string | null;
  updatedAt: string;
}

export interface ApplicationDetail extends ApplicationSummary {
  dateOfBirth: string;
  phone: string;
  address: string;
  city: string;
  reviewNote: string | null;
  manuallyInspected: boolean;
  decidedAt: string | null;
  documents: KycDocument[];
  timeline: AuditEvent[];
}

export type ReviewDecision = "approve" | "reject" | "request_resubmission";
export type ApplicationStats = Record<"total" | "approved" | "pending" | "rejected" | "resubmission_requested", number>;

export type OcrStage = "checking" | "preparing" | "reading" | "extracting";
export type OcrProgress = { stage: OcrStage; percent: number };
