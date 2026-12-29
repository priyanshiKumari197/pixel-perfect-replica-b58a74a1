import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { checkFile, FILE_EXTENSIONS } from "./kyc/file-rules";
import { documentTypeSchema, registrationSchema, reviewSchema } from "./kyc/schemas";
import type { ApplicationStats, ApplicationStatus } from "./kyc/types";
import { BUCKET, fail, isReviewer, loadApplication, prepareOcrRecord, requireReviewer, SUMMARY_COLUMNS, toSummary } from "./applications.server";

const STATUSES: ApplicationStatus[] = ["pending", "approved", "rejected", "resubmission_requested"];
const PAGE_SIZE = 10;

export const getAccount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const email = context.claims["email"];
    return { email: typeof email === "string" ? email : "", isReviewer: await isReviewer(context.supabase, context.userId) };
  });

export const listMyApplications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("applications")
      .select(SUMMARY_COLUMNS)
      .eq("owner_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) fail(error, "We couldn't load your applications. Try again.");
    return data.map(toSummary);
  });

export const getMyApplication = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string() }).parse(d))
  .handler(({ data, context }) => loadApplication(context.supabase, context.userId, data.id, "customer"));

export const registerApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => registrationSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: id, error } = await supabaseAdmin.rpc("register_application", {
      _owner_id: context.userId,
      _full_name: data.fullName,
      _date_of_birth: data.dateOfBirth,
      _email: data.email,
      _phone: data.phone,
      _address: data.address,
      _city: data.city,
      _account_type: data.accountType,
    });
    if (error) fail(error, "We couldn't save your application. Try again.");
    return { id };
  });

export const submitDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => {
    if (!(d instanceof FormData)) throw new Error("Choose a document first.");
    const file = d.get("file");
    if (!(file instanceof File)) throw new Error("Choose a document first.");
    const fields = z
      .object({
        applicationId: z.uuid(),
        documentType: documentTypeSchema,
        confirmed: z.literal("yes", "Confirm that this is a fictional sample."),
        analysis: z.string().max(20_000),
      })
      .parse({
        applicationId: d.get("applicationId"),
        documentType: d.get("documentType"),
        confirmed: d.get("confirmed"),
        analysis: d.get("analysis"),
      });
    return { ...fields, file };
  })
  .handler(async ({ data, context }) => {
    const checked = await checkFile(data.file);
    if ("error" in checked) throw new Error(checked.error);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: owned, error: ownerError } = await context.supabase
      .from("applications")
      .select("id")
      .eq("id", data.applicationId)
      .eq("owner_id", context.userId)
      .in("status", ["draft", "resubmission_requested"])
      .maybeSingle();
    if (ownerError) fail(ownerError, "We couldn't check this application. Try again.");
    if (!owned) throw new Error("This application isn't waiting for a document.");

    const ocr = await prepareOcrRecord(supabaseAdmin, data.applicationId, JSON.parse(data.analysis));
    const documentId = crypto.randomUUID();
    const path = `${context.userId}/${data.applicationId}/${documentId}.${FILE_EXTENSIONS[checked.type]}`;
    const upload = await supabaseAdmin.storage.from(BUCKET).upload(path, data.file, { contentType: checked.type });
    if (upload.error) fail(upload.error, "We couldn't save your document. Try again.");

    const { error } = await supabaseAdmin.rpc("submit_document", {
      _owner_id: context.userId,
      _application_id: data.applicationId,
      _document_id: documentId,
      _document_type: data.documentType,
      _storage_path: path,
      _file_name: data.file.name.slice(0, 200) || "document",
      _mime_type: checked.type,
      _size_bytes: data.file.size,
      _ocr: ocr,
    });
    if (error) {
      await supabaseAdmin.storage.from(BUCKET).remove([path]);
      fail(error, "We couldn't submit your document. Try again.");
    }
    return { documentId };
  });

export const getReviewStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ApplicationStats> => {
    await requireReviewer(context.supabase, context.userId);
    const { data, error } = await context.supabase.rpc("application_stats");
    if (error) fail(error, "We couldn't load the totals. Try again.");
    const count = (status: ApplicationStatus) => Number(data.find((row) => row.status === status)?.total ?? 0);
    return {
      total: data.reduce((sum, row) => sum + Number(row.total), 0),
      approved: count("approved"),
      pending: count("pending"),
      rejected: count("rejected"),
      resubmission_requested: count("resubmission_requested"),
    };
  });

export const listApplicationsForReview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ q: z.string().max(100), status: z.string().max(40), page: z.number().int() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireReviewer(context.supabase, context.userId);
    const page = Math.max(1, data.page);
    let query = context.supabase.from("applications").select(SUMMARY_COLUMNS, { count: "exact" }).neq("status", "draft");
    const status = STATUSES.find((s) => s === data.status);
    if (status) query = query.eq("status", status);
    // Only characters that cannot change the filter's meaning.
    const term = data.q.replace(/[^\p{L}\p{N}@.\s-]/gu, "").trim();
    if (term) query = query.or(`full_name.ilike.%${term}%,reference.ilike.%${term}%,email.ilike.%${term}%`);
    const { data: rows, error, count } = await query
      .order("submitted_at", { ascending: false })
      .order("id")
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
    // A page past the end is an empty page, not a failure.
    if (error && error.code !== "PGRST103") fail(error, "We couldn't load the applications. Try again.");
    return { rows: (rows ?? []).map(toSummary), total: count ?? 0, page, pages: Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE)) };
  });

export const getApplicationForReview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireReviewer(context.supabase, context.userId);
    return loadApplication(context.supabase, context.userId, data.id, "reviewer");
  });

export const saveReviewerReading = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ applicationId: z.uuid(), documentId: z.uuid(), analysis: z.unknown() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireReviewer(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ocr = await prepareOcrRecord(supabaseAdmin, data.applicationId, data.analysis);
    const email = context.claims["email"];
    const { error } = await supabaseAdmin.rpc("record_reviewer_ocr", {
      _reviewer_id: context.userId,
      _reviewer_label: typeof email === "string" ? email : "Reviewer",
      _application_id: data.applicationId,
      _document_id: data.documentId,
      _ocr: ocr,
    });
    if (error) fail(error, "We couldn't save the new reading. Try again.");
    return { ok: true };
  });

export const reviewApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => reviewSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("review_application", {
      _application_id: data.applicationId,
      _decision: data.decision,
      _note: data.note,
      _inspected: data.inspected,
    });
    if (error) fail(error, "We couldn't save your decision. Try again.");
    return { ok: true };
  });
