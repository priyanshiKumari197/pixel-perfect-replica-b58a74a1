import { z } from "zod";
import { findRestrictedIdentity } from "./restricted";
import { ageOn } from "./validation";

const safeText = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, `Enter your ${label}.`)
    .max(max, `Keep your ${label} under ${max} characters.`)
    .refine((value) => !findRestrictedIdentity(value), "Don't enter Aadhaar or PAN details. This is a demo.");

export const registrationSchema = z.object({
  fullName: safeText("full name", 2, 100).refine((v) => /^[\p{L}\s.'’-]+$/u.test(v), "Use letters, spaces and hyphens only."),
  dateOfBirth: z.iso.date("Enter your date of birth.").refine((v) => {
    const age = ageOn(v);
    return age >= 18 && age <= 120;
  }, "You need to be 18 or older."),
  email: z.email("Enter a valid email address.").max(255),
  phone: z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/, "Enter a phone number with 7 to 20 digits."),
  address: safeText("street address", 4, 200),
  city: safeText("city", 2, 80),
  accountType: z.enum(["everyday", "savings", "business"], "Choose an account."),
});
export type RegistrationInput = z.infer<typeof registrationSchema>;

export const documentTypeSchema = z.enum(["identity_card", "passport", "residence_permit"]);

const field = (value: z.ZodType<string>) =>
  z
    .object({
      value: value.nullable(),
      confidence: z.number().min(0).max(100).nullable(),
      state: z.enum(["read", "low_confidence", "unreadable", "missing"]),
    })
    .refine((f) => (f.value === null) === (f.state === "unreadable" || f.state === "missing"));

export const analysisSchema = z.object({
  confidence: z.number().min(0).max(100),
  fields: z.object({
    full_name: field(z.string().max(100)),
    date_of_birth: field(z.iso.date()),
    document_number: field(z.string().regex(/^[A-Z]{2}-\d{4}-\d{4}$/)),
  }),
  quality: z.object({
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    sharpness: z.number().nonnegative(),
    contrast: z.number().nonnegative(),
    rotation: z.number().min(-45).max(45),
  }),
  rawText: z.string().max(8000),
});

export const reviewSchema = z
  .object({
    applicationId: z.uuid(),
    decision: z.enum(["approve", "reject", "request_resubmission"]),
    note: z.string().trim().max(500, "Keep the note under 500 characters."),
    inspected: z.boolean(),
  })
  .refine((v) => v.decision !== "approve" || v.inspected, { path: ["inspected"], message: "Look at the document yourself before approving." })
  .refine((v) => v.decision === "approve" || v.note.length >= 5, { path: ["note"], message: "Tell the customer why, in at least 5 characters." });
export type ReviewInput = z.infer<typeof reviewSchema>;
