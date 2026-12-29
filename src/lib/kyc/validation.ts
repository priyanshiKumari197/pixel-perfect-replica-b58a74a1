import { FIELD_KEYS, FIELD_LABELS } from "./labels";
import type { OcrAnalysis, ValidationCheck } from "./types";

interface Applicant {
  fullName: string;
  dateOfBirth: string;
}

const normalise = (name: string) =>
  name.normalize("NFD").replace(/[^\p{L}\s]/gu, "").toLowerCase().split(/\s+/).filter(Boolean).sort().join(" ");

export function ageOn(dateOfBirth: string, today = new Date()): number {
  const born = new Date(dateOfBirth);
  const age = today.getUTCFullYear() - born.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < born.getUTCMonth() ||
    (today.getUTCMonth() === born.getUTCMonth() && today.getUTCDate() < born.getUTCDate());
  return beforeBirthday ? age - 1 : age;
}

/** Compares what was read with what was typed. None of these checks tests authenticity. */
export function buildChecks(analysis: OcrAnalysis, applicant: Applicant, numberAlreadyUsed: boolean): ValidationCheck[] {
  const { fields, quality } = analysis;
  const unread = FIELD_KEYS.filter((key) => fields[key].value === null);
  const uncertain = FIELD_KEYS.filter((key) => fields[key].state === "low_confidence");
  const names = (keys: typeof unread) => keys.map((key) => FIELD_LABELS[key].toLowerCase()).join(", ");
  const checks: ValidationCheck[] = [];

  const clear = Math.min(quality.width, quality.height) >= 600 && quality.sharpness >= 60;
  checks.push({
    key: "image_quality",
    label: "Image quality",
    result: clear ? "pass" : "warn",
    detail: clear ? "Large and sharp enough to read." : "Small or blurred, so some text may be misread.",
  });
  checks.push({
    key: "fields_found",
    label: "Required details found",
    result: unread.length ? "fail" : uncertain.length ? "warn" : "pass",
    detail: unread.length
      ? `Could not read: ${names(unread)}.`
      : uncertain.length
        ? `Check by eye: ${names(uncertain)}.`
        : "Name, date of birth and document number were read.",
  });

  const readName = fields.full_name.value;
  const nameMatches = readName !== null && normalise(readName) === normalise(applicant.fullName);
  checks.push({
    key: "name_match",
    label: "Name matches the application",
    result: readName === null ? "warn" : nameMatches ? "pass" : "fail",
    detail: readName === null ? "No name was read to compare." : nameMatches ? "Same name on both." : `The document reads "${readName}".`,
  });

  const readBirth = fields.date_of_birth.value;
  const birthMatches = readBirth === applicant.dateOfBirth;
  checks.push({
    key: "dob_match",
    label: "Date of birth matches",
    result: readBirth === null ? "warn" : birthMatches ? "pass" : "fail",
    detail: readBirth === null ? "No date was read to compare." : birthMatches ? "Same date on both." : `The document reads ${readBirth}.`,
  });

  checks.push({
    key: "number_unique",
    label: "Document number not used before",
    result: fields.document_number.value === null ? "warn" : numberAlreadyUsed ? "fail" : "pass",
    detail:
      fields.document_number.value === null
        ? "No number was read to compare."
        : numberAlreadyUsed
          ? "Another application uses this number."
          : "No other application uses it.",
  });

  const marked = /specimen|fictional|sample/i.test(analysis.rawText);
  checks.push({
    key: "sample_marking",
    label: "Marked as a fictional sample",
    result: marked ? "pass" : "warn",
    detail: marked ? "The sample marking was read." : "No sample marking was read. Confirm this is not a real document.",
  });
  return checks;
}
