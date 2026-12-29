import { DOCUMENT_LABELS } from "@/lib/kyc/labels";
import { SAMPLES, type SampleDocument } from "@/lib/kyc/samples";
import { cn } from "@/lib/utils";

interface SamplePickerProps {
  onPick: (sample: SampleDocument) => void;
  selectedId?: string | null;
  /** The applicant's name, so the matching sample can be pointed out. */
  applicant?: string;
  className?: string;
}

export function SamplePicker({ onPick, selectedId, applicant, className }: SamplePickerProps) {
  return (
    <ul className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5", className)}>
      {SAMPLES.map((sample) => (
        <li key={sample.id}>
          <button
            type="button"
            onClick={() => onPick(sample)}
            aria-pressed={selectedId === sample.id}
            className="group w-full cursor-pointer rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            <img
              src={sample.imageUrl}
              alt=""
              className={cn(
                "aspect-[1.55] w-full rounded-md border object-cover transition-shadow group-hover:shadow-panel",
                selectedId === sample.id && "ring-2 ring-primary ring-offset-2",
              )}
            />
            <span className="mt-2 block truncate text-sm font-medium">{sample.person.fullName}</span>
            <span className="block text-[13px] text-muted-foreground">
              {applicant === sample.person.fullName ? <strong className="font-medium text-primary">Matches your details</strong> : `${DOCUMENT_LABELS[sample.documentType]}, ${sample.condition.toLowerCase()}`}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
