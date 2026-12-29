import type { OcrAnalysis, OcrProgress } from "./types";

/** Reads a document on this device. The large reading tools load only when they are needed. */
export async function readDocument(file: Blob, onProgress: (progress: OcrProgress) => void): Promise<OcrAnalysis> {
  const { runOcr } = await import("./run-ocr");
  return runOcr(file, onProgress);
}
