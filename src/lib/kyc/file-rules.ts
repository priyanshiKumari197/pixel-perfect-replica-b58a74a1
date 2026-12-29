export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_TYPES = ["image/png", "image/jpeg", "application/pdf"] as const;
export type AcceptedType = (typeof ACCEPTED_TYPES)[number];
export const FILE_EXTENSIONS: Record<AcceptedType, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "application/pdf": "pdf",
};

const SIGNATURES: Record<AcceptedType, number[]> = {
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/jpeg": [0xff, 0xd8, 0xff],
  "application/pdf": [0x25, 0x50, 0x44, 0x46, 0x2d],
};

/** The type comes from the file's first bytes; a file name or browser label can say anything. */
export function detectFileType(bytes: Uint8Array): AcceptedType | null {
  return ACCEPTED_TYPES.find((type) => SIGNATURES[type].every((byte, i) => bytes[i] === byte)) ?? null;
}

export async function checkFile(file: Blob): Promise<{ type: AcceptedType } | { error: string }> {
  if (file.size === 0) return { error: "This file is empty. Choose another one." };
  if (file.size > MAX_FILE_BYTES) return { error: "This file is over 5 MB. Choose a smaller one." };
  const type = detectFileType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  return type ? { type } : { error: "This isn't a PNG, JPG or PDF. Choose one of those formats." };
}
