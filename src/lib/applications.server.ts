import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { analysisSchema } from "./kyc/schemas";
import { findRestrictedIdentity, RESTRICTED_MESSAGE } from "./kyc/restricted";
import { buildChecks } from "./kyc/validation";
import type { AccountType, ApplicationDetail, ApplicationSummary, AuditEvent, DocumentType, ExtractedFields, ImageQuality, KycDocument, OcrAnalysis, ValidationCheck } from "./kyc/types";

type Client = SupabaseClient<Database>;
type ApplicationRow = Database["public"]["Tables"]["applications"]["Row"];

export const BUCKET = "identity-documents";
const LINK_SECONDS = 15 * 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const SUMMARY_COLUMNS = "id, reference, full_name, email, account_type, status, is_demo, created_at, submitted_at, updated_at";

const KNOWN_ERRORS: Record<string, string> = {
  APPLICATION_NOT_FOUND: "This application can't be found.",
  UPLOAD_NOT_ALLOWED: "This application isn't waiting for a document.",
  NOT_A_REVIEWER: "Only reviewers can do this.",
  ALREADY_DECIDED: "This application has already been decided. Reload to see the latest status.",
  INSPECTION_REQUIRED: "Look at the document yourself before approving.",
  NOTE_REQUIRED: "Tell the customer why, in at least 5 characters.",
};

/** Turns a database failure into a message that is safe to show; details stay in the server log. */
export function fail(error: { message: string }, fallback: string): never {
  const known = Object.keys(KNOWN_ERRORS).find((code) => error.message.includes(code));
  if (!known) console.error(error);
  throw new Error(known ? KNOWN_ERRORS[known] : fallback);
}

export async function isReviewer(supabase: Client, userId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "reviewer" });
  if (error) fail(error, "We couldn't check your access. Try again.");
  return data === true;
}

export async function requireReviewer(supabase: Client, userId: string): Promise<void> {
  if (!(await isReviewer(supabase, userId))) throw new Error("Only reviewers can do this.");
}

export function toSummary(row: Pick<ApplicationRow, "id" | "reference" | "full_name" | "email" | "account_type" | "status" | "is_demo" | "created_at" | "submitted_at" | "updated_at">): ApplicationSummary {
  return {
    id: row.id,
    reference: row.reference,
    fullName: row.full_name,
    email: row.email,
    accountType: row.account_type as AccountType,
    status: row.status,
    isDemo: row.is_demo,
    createdAt: row.created_at,
    submittedAt: row.submitted_at,
    updatedAt: row.updated_at,
  };
}

async function loadDocuments(supabase: Client, applicationId: string): Promise<KycDocument[]> {
  const { data, error } = await supabase
    .from("documents")
    .select("*, ocr_results(*)")
    .eq("application_id", applicationId)
    .order("version", { ascending: false })
    .order("created_at", { referencedTable: "ocr_results", ascending: false })
    .limit(1, { referencedTable: "ocr_results" });
  if (error) fail(error, "We couldn't load the documents. Try again.");
  if (data.length === 0) return [];
  const { data: links } = await supabase.storage.from(BUCKET).createSignedUrls(data.map((d) => d.storage_path), LINK_SECONDS);
  return data.map((row) => {
    const ocr = row.ocr_results[0];
    return {
      id: row.id,
      documentType: row.document_type as DocumentType,
      fileName: row.file_name,
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes,
      version: row.version,
      createdAt: row.created_at,
      url: links?.find((link) => link.path === row.storage_path)?.signedUrl ?? null,
      ocr: ocr
        ? {
            id: ocr.id,
            runBy: ocr.run_by as "customer" | "reviewer",
            confidence: Number(ocr.confidence),
            fields: ocr.fields as unknown as ExtractedFields,
            quality: ocr.quality as unknown as ImageQuality,
            checks: ocr.checks as unknown as ValidationCheck[],
            rawText: ocr.raw_text,
            createdAt: ocr.created_at,
          }
        : null,
    };
  });
}

async function loadTimeline(supabase: Client, applicationId: string, view: "customer" | "reviewer"): Promise<AuditEvent[]> {
  const query =
    view === "reviewer"
      ? await supabase.from("audit_events").select("*").eq("application_id", applicationId).order("created_at", { ascending: false })
      : await supabase.rpc("application_timeline", { _application_id: applicationId });
  if (query.error) fail(query.error, "We couldn't load the history. Try again.");
  return (query.data ?? []).map((row) => ({
    id: row.id,
    actorRole: row.actor_role as AuditEvent["actorRole"],
    actorLabel: "actor_label" in row ? row.actor_label : null,
    action: row.action,
    fromStatus: row.from_status,
    toStatus: row.to_status,
    note: row.note,
    createdAt: row.created_at,
  }));
}

export async function loadApplication(supabase: Client, userId: string, id: string, view: "customer" | "reviewer"): Promise<ApplicationDetail | null> {
  if (!UUID.test(id)) return null;
  let query = supabase.from("applications").select("*").eq("id", id);
  query = view === "customer" ? query.eq("owner_id", userId) : query.neq("status", "draft");
  const { data: row, error } = await query.maybeSingle();
  if (error) fail(error, "We couldn't load this application. Try again.");
  if (!row) return null;
  const [documents, timeline] = await Promise.all([loadDocuments(supabase, id), loadTimeline(supabase, id, view)]);
  return {
    ...toSummary(row),
    dateOfBirth: row.date_of_birth,
    phone: row.phone,
    address: row.address,
    city: row.city,
    reviewNote: row.review_note,
    manuallyInspected: row.manually_inspected,
    decidedAt: row.decided_at,
    documents,
    timeline,
  };
}

/** Validates what the browser read and adds the server's own comparison checks. */
export async function prepareOcrRecord(admin: Client, applicationId: string, input: unknown): Promise<Json> {
  const parsed = analysisSchema.safeParse(input);
  if (!parsed.success) throw new Error("The reading result was incomplete. Read the document again.");
  const analysis: OcrAnalysis = parsed.data;
  const values = Object.values(analysis.fields).map((f) => f.value ?? "");
  if (findRestrictedIdentity([analysis.rawText, ...values].join("\n"))) throw new Error(RESTRICTED_MESSAGE);

  const { data: applicant, error } = await admin.from("applications").select("full_name, date_of_birth").eq("id", applicationId).maybeSingle();
  if (error) fail(error, "We couldn't check this document. Try again.");
  if (!applicant) throw new Error("This application can't be found.");

  const number = analysis.fields.document_number.value;
  let used = false;
  if (number) {
    const { data, error: lookupError } = await admin
      .from("ocr_results")
      .select("id, documents!inner(application_id)")
      .eq("document_number", number)
      .neq("documents.application_id", applicationId)
      .limit(1);
    if (lookupError) fail(lookupError, "We couldn't check this document. Try again.");
    used = data.length > 0;
  }
  const checks = buildChecks(analysis, { fullName: applicant.full_name, dateOfBirth: applicant.date_of_birth }, used);
  return {
    confidence: analysis.confidence,
    fields: analysis.fields,
    quality: analysis.quality,
    checks,
    raw_text: analysis.rawText,
    document_number: number,
  } as unknown as Json;
}
