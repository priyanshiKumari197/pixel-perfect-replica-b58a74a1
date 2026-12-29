// @vitest-environment node
import { describe, expect, it } from "vitest";
import { extractFields, parseDocumentNumber } from "@/lib/kyc/extract-fields";
import { checkFile, MAX_FILE_BYTES } from "@/lib/kyc/file-rules";
import { findRestrictedIdentity } from "@/lib/kyc/restricted";
import { reviewSchema } from "@/lib/kyc/schemas";
import { buildChecks } from "@/lib/kyc/validation";

const lines = (...text: string[]) => text.map((t) => ({ text: t, confidence: 90 }));

describe("field extraction", () => {
  it("reads name, date of birth and document number", () => {
    const fields = extractFields(
      lines("Full name", "Kaspar Wendell", "Date of birth", "30JUN 1975", "Document number", "! VY-9047-3362", "Date of issue", "07 APR 2020"),
    );
    expect(fields.full_name.value).toBe("Kaspar Wendell");
    expect(fields.date_of_birth.value).toBe("1975-06-30");
    expect(fields.document_number.value).toBe("VY-9047-3362");
  });

  it("reports an unreadable or missing field instead of guessing", () => {
    const fields = extractFields(lines("Full name", "Dorian Hale", "Document number", "~ oe", "Date of issue", "05 OCT 2019"));
    expect(fields.document_number).toEqual({ value: null, confidence: null, state: "unreadable" });
    expect(fields.date_of_birth).toEqual({ value: null, confidence: null, state: "missing" });
  });

  it("corrects letters misread inside the number", () => {
    expect(parseDocumentNumber("EL-74B2-O193")).toBe("EL-7482-0193");
  });
});

describe("real identity details are refused", () => {
  it.each(["ABCPE1234F", "2345 6789 0123", "Aadhaar", "INCOME TAX DEPARTMENT"])("%s", (text) => {
    expect(findRestrictedIdentity(text)).toBe(true);
  });
  it("accepts the fictional format", () => {
    expect(findRestrictedIdentity("SPECIMEN EL-7482-0193 14 APR 1991 02 MAR 2032")).toBe(false);
  });
});

describe("uploads", () => {
  it("refuses a file whose contents are not an accepted type", async () => {
    expect(await checkFile(new File(["<script>"], "id.png", { type: "image/png" }))).toHaveProperty("error");
  });
  it("refuses a file over 5 MB", async () => {
    expect(await checkFile(new File([new Uint8Array(MAX_FILE_BYTES + 1)], "id.png"))).toHaveProperty("error");
  });
});

describe("review", () => {
  const base = { applicationId: "3f0c1c52-5f0b-4b52-9d3a-0a5a8c0b7f11", note: "", inspected: false };
  it("needs the reviewer to inspect the document before approving", () => {
    expect(reviewSchema.safeParse({ ...base, decision: "approve" }).success).toBe(false);
    expect(reviewSchema.safeParse({ ...base, decision: "approve", inspected: true }).success).toBe(true);
  });
  it("needs a reason to reject or ask for a new document", () => {
    expect(reviewSchema.safeParse({ ...base, decision: "reject" }).success).toBe(false);
    expect(reviewSchema.safeParse({ ...base, decision: "request_resubmission", note: "Number is covered" }).success).toBe(true);
  });
  it("flags a document that names someone else", () => {
    const checks = buildChecks(
      {
        confidence: 95,
        fields: extractFields(lines("Full name", "Mira Solenne", "Date of birth", "14 APR 1991", "Document number", "EL-7482-0193")),
        quality: { width: 1400, height: 880, sharpness: 500, contrast: 200, rotation: 0 },
        rawText: "SPECIMEN",
      },
      { fullName: "Someone Else", dateOfBirth: "1991-04-14" },
      false,
    );
    expect(checks.find((c) => c.key === "name_match")?.result).toBe("fail");
    expect(checks.find((c) => c.key === "dob_match")?.result).toBe("pass");
  });
});
