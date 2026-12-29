import type { ExtractedField, ExtractedFields, FieldKey, OcrLine } from "./types";

export const LOW_CONFIDENCE = 70;

const LABELS: Record<FieldKey, RegExp> = {
  full_name: /\b(?:full\s*name|name\s+of\s+holder|name)\b\s*[:.\-]?/i,
  date_of_birth: /\b(?:date\s*of\s*birth|birth\s*date|d\.?o\.?b\.?)(?![a-z])\s*[:.\-]?/i,
  document_number: /\b(?:document|card|passport|permit)\s*(?:number|no\.?|num)(?![a-z])\s*[:.\-]?/i,
};
const ANY_LABEL = /full\s*name|date\s*of|document\s*n|nationality|\bsex\b/i;
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function toIsoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return valid && year >= 1900 && date.getTime() <= Date.now() ? date.toISOString().slice(0, 10) : null;
}

export function parseDate(text: string): string | null {
  const named = /(\d{1,2})\s*[ .\-/]?\s*([A-Za-z]{3})[A-Za-z]*\s*[ .\-/,]?\s*(\d{4})/.exec(text);
  if (named) {
    const month = MONTHS.indexOf((named[2] ?? "").toUpperCase()) + 1;
    if (month > 0) return toIsoDate(Number(named[3]), month, Number(named[1]));
  }
  const iso = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(text);
  if (iso) return toIsoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const dayFirst = /(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(text);
  return dayFirst ? toIsoDate(Number(dayFirst[3]), Number(dayFirst[2]), Number(dayFirst[1])) : null;
}

export function parseName(text: string): string | null {
  const words = text.match(/\p{Lu}[\p{L}'’-]+/gu) ?? [];
  const name = words.join(" ");
  const letters = text.replace(/[^\p{L}]/gu, "").length;
  // Reject noise: at least two words, and most of the line's letters belong to them.
  return words.length >= 2 && words.length <= 5 && name.replace(/[^\p{L}]/gu, "").length >= letters * 0.75 ? name : null;
}

const DIGIT_FIXES: Record<string, string> = { O: "0", Q: "0", D: "0", I: "1", L: "1", Z: "2", S: "5", B: "8", G: "6" };

/** Sample documents use two letters and two groups of four digits, such as EL-7482-0193. */
export function parseDocumentNumber(text: string): string | null {
  const match = /(?<![A-Z0-9])([A-Z]{2})\s*[-–—_. ]?\s*([0-9OQDILZSBG]{4})\s*[-–—_. ]\s*([0-9OQDILZSBG]{4})(?![A-Z0-9])/.exec(text.toUpperCase());
  if (!match) return null;
  const groups = [match[2] ?? "", match[3] ?? ""];
  // Mostly digits, so ordinary words are never "corrected" into a number.
  if ((groups.join("").match(/\d/g) ?? []).length < 5) return null;
  const digits = groups.map((group) => [...group].map((c) => DIGIT_FIXES[c] ?? c).join(""));
  return `${match[1]}-${digits.join("-")}`;
}

const PARSERS: Record<FieldKey, (text: string) => string | null> = {
  full_name: parseName,
  date_of_birth: parseDate,
  document_number: parseDocumentNumber,
};

function found(value: string, confidence: number): ExtractedField {
  return { value, confidence: Math.round(confidence), state: confidence < LOW_CONFIDENCE ? "low_confidence" : "read" };
}

function extractField(key: FieldKey, lines: OcrLine[]): ExtractedField {
  const parse = PARSERS[key];
  const labelIndex = lines.findIndex((line) => LABELS[key].test(line.text));
  if (labelIndex >= 0) {
    const labelLine = lines[labelIndex];
    if (labelLine) {
      const match = LABELS[key].exec(labelLine.text);
      const value = parse(labelLine.text.slice((match?.index ?? 0) + (match?.[0].length ?? 0)));
      if (value) return found(value, labelLine.confidence);
    }
    for (const line of lines.slice(labelIndex + 1, labelIndex + 4)) {
      if (ANY_LABEL.test(line.text)) break;
      const value = parse(line.text);
      if (value) return found(value, line.confidence);
    }
  }
  // A document number has a shape of its own. A name or date without its label could be anything.
  if (key === "document_number") {
    for (const line of lines) {
      const value = parse(line.text);
      if (value) return found(value, line.confidence);
    }
  }
  return { value: null, confidence: null, state: labelIndex >= 0 ? "unreadable" : "missing" };
}

export function extractFields(lines: OcrLine[]): ExtractedFields {
  return {
    full_name: extractField("full_name", lines),
    date_of_birth: extractField("date_of_birth", lines),
    document_number: extractField("document_number", lines),
  };
}
