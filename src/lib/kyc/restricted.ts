/**
 * This is a demo, so real Aadhaar and PAN details must never be stored.
 * Anything that looks like one is refused before it leaves the page, and again on the server.
 */
const RESTRICTED_WORDS = /aadh?aar|permanent\s+account\s+number|income\s+tax\s+department|unique\s+identification\s+authority|government\s+of\s+india/i;
const PAN_SHAPE = /\b[A-Z]{3}[ABCFGHLJPTK][A-Z]\d{4}[A-Z]\b/;
const AADHAAR_SHAPE = /(?<!\d)[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}(?!\d)/;

export const RESTRICTED_MESSAGE =
  "This looks like a real Aadhaar or PAN document. Nothing was saved. Use one of the fictional samples instead.";

export function findRestrictedIdentity(text: string): boolean {
  return RESTRICTED_WORDS.test(text) || PAN_SHAPE.test(text) || AADHAAR_SHAPE.test(text);
}
