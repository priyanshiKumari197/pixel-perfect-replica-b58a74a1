import { useEffect, useState } from "react";
import { FileWarning } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface DocumentImageProps {
  /** A link to the stored file, or the file itself before it is uploaded. */
  source: string | Blob;
  mimeType: string;
  alt: string;
  className?: string;
}

async function toImageUrl(source: string | Blob, isPdf: boolean): Promise<string> {
  if (!isPdf) return typeof source === "string" ? source : URL.createObjectURL(source);
  const file = typeof source === "string" ? await (await fetch(source)).blob() : source;
  const { renderPdf } = await import("@/lib/kyc/render-pdf");
  return (await renderPdf(file)).toDataURL("image/jpeg", 0.9);
}

/** Shows an image, or the first page of a PDF, the same way on every device. */
export function DocumentImage({ source, mimeType, alt, className }: DocumentImageProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let made: string | null = null;
    setUrl(null);
    setFailed(false);
    toImageUrl(source, mimeType === "application/pdf").then(
      (next) => {
        made = next;
        if (active) setUrl(next);
        else if (next.startsWith("blob:")) URL.revokeObjectURL(next);
      },
      () => active && setFailed(true),
    );
    return () => {
      active = false;
      if (made?.startsWith("blob:")) URL.revokeObjectURL(made);
    };
  }, [source, mimeType]);

  if (failed) {
    return (
      <div className={cn("flex min-h-48 flex-col items-center justify-center gap-2 rounded-md bg-muted p-6 text-center text-muted-foreground", className)}>
        <FileWarning className="size-6" aria-hidden="true" />
        This preview couldn't be shown.
      </div>
    );
  }
  if (!url) return <Skeleton className={cn("aspect-[1.6] w-full", className)} />;
  return <img src={url} alt={alt} onError={() => setFailed(true)} className={cn("w-full rounded-md border bg-muted object-contain", className)} />;
}
