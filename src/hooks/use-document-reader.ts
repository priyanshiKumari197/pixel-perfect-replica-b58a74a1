import { useCallback, useRef, useState } from "react";
import { errorMessage } from "@/lib/error-message";
import { readDocument } from "@/lib/kyc/read-document";
import type { OcrAnalysis, OcrProgress } from "@/lib/kyc/types";

interface ReaderState {
  file: File | null;
  progress: OcrProgress | null;
  analysis: OcrAnalysis | null;
  error: string | null;
}
const EMPTY: ReaderState = { file: null, progress: null, analysis: null, error: null };

/** Reads one file at a time; choosing another file discards an unfinished reading. */
export function useDocumentReader() {
  const [state, setState] = useState(EMPTY);
  const run = useRef(0);

  const read = useCallback(async (source: File | (() => Promise<File>)) => {
    const id = ++run.current;
    const update = (next: Partial<ReaderState>) => {
      if (id === run.current) setState((previous) => ({ ...previous, ...next }));
    };
    setState({ ...EMPTY, progress: { stage: "checking", percent: 2 } });
    try {
      const file = typeof source === "function" ? await source() : source;
      update({ file });
      update({ analysis: await readDocument(file, (progress) => update({ progress })), progress: null });
    } catch (error) {
      update({ error: errorMessage(error, "This document couldn't be read. Try another file."), progress: null });
    }
  }, []);

  const reset = useCallback(() => {
    run.current++;
    setState(EMPTY);
  }, []);

  return { ...state, read, reset };
}
