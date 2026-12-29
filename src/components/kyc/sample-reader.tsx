import { useState } from "react";
import { ScanText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDocumentReader } from "@/hooks/use-document-reader";
import { loadSample, SAMPLES, type SampleDocument } from "@/lib/kyc/samples";
import { ReadingProgress } from "./reading-progress";
import { ConfidenceSplit, ExtractedFieldList } from "./reading-results";
import { SamplePicker } from "./sample-picker";
import { InlineError } from "./states";

/** A live reading on the public page. Nothing is uploaded or saved. */
export function SampleReader() {
  const reader = useDocumentReader();
  const [sample, setSample] = useState<SampleDocument | undefined>(SAMPLES[0]);
  if (!sample) return null;
  const read = (next: SampleDocument) => {
    setSample(next);
    void reader.read(() => loadSample(next));
  };
  return (
    <div className="rounded-xl border bg-card shadow-panel">
      <div className="grid lg:grid-cols-[1.15fr_1fr]">
        <div className="border-b p-4 sm:p-6 lg:border-b-0 lg:border-r">
          <img
            src={sample.imageUrl}
            alt={`Fictional specimen document for ${sample.person.fullName}`}
            fetchPriority="high"
            className="aspect-[1.55] w-full rounded-md border bg-muted object-contain"
          />
        </div>
        <div className="flex min-h-[340px] flex-col justify-center p-5 sm:p-6">
          {reader.progress ? (
            <ReadingProgress progress={reader.progress} />
          ) : reader.analysis ? (
            <div className="space-y-5">
              <ExtractedFieldList fields={reader.analysis.fields} />
              <ConfidenceSplit confidence={reader.analysis.confidence} inspected={false} />
            </div>
          ) : (
            <div className="space-y-4">
              {reader.error && <InlineError message={reader.error} />}
              <h2 className="text-xl font-semibold tracking-tight">See what the reader finds</h2>
              <p className="text-muted-foreground">It runs on your device. Nothing is uploaded or saved.</p>
              <Button size="lg" onClick={() => read(sample)}>
                <ScanText aria-hidden="true" />
                Read this document
              </Button>
            </div>
          )}
        </div>
      </div>
      <div className="border-t p-4 sm:p-6">
        <SamplePicker onPick={read} selectedId={sample.id} />
      </div>
    </div>
  );
}
