import type { AccountType, ApplicationStatus, DocumentType, FieldKey, OcrStage } from "./types";

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  draft: "Document needed",
  pending: "In review",
  approved: "Approved",
  rejected: "Rejected",
  resubmission_requested: "New document requested",
};

export const DOCUMENT_LABELS: Record<DocumentType, string> = {
  identity_card: "Identity card",
  passport: "Passport",
  residence_permit: "Residence permit",
};

export const ACCOUNT_LABELS: Record<AccountType, string> = {
  everyday: "Everyday account",
  savings: "Savings account",
  business: "Business account",
};

export const FIELD_LABELS: Record<FieldKey, string> = {
  full_name: "Full name",
  date_of_birth: "Date of birth",
  document_number: "Document number",
};

export const FIELD_KEYS: FieldKey[] = ["full_name", "date_of_birth", "document_number"];

export const STAGE_LABELS: Record<OcrStage, string> = {
  checking: "Checking the file",
  preparing: "Cleaning up the image",
  reading: "Reading the text",
  extracting: "Finding name, date of birth and number",
};

export const ACTION_LABELS: Record<string, string> = {
  registered: "Application created",
  document_submitted: "Document submitted",
  document_resubmitted: "New document submitted",
  approved: "Application approved",
  rejected: "Application rejected",
  resubmission_requested: "New document requested",
  ocr_rerun: "Text read again",
};

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const timeFormat = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function formatDate(value: string | null): string {
  if (!value) return "Not yet";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date);
}

export function formatDateTime(value: string): string {
  return timeFormat.format(new Date(value));
}

export function formatBytes(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
