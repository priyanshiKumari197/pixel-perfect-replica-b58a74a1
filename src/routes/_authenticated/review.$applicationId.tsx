import { createFileRoute, notFound } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageLoading } from "@/components/kyc/states";
import { ReviewApplicationView } from "@/components/views/review-application";
import { reviewApplication, saveReviewerReading } from "@/lib/applications.functions";
import { readDocument } from "@/lib/kyc/read-document";
import { reviewQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/review/$applicationId")({
  head: () => ({ meta: [{ title: "Review application | KYCFlow AI" }] }),
  loader: async ({ context, params }) => {
    if (!(await context.queryClient.ensureQueryData(reviewQuery(params.applicationId)))) throw notFound();
  },
  pendingComponent: PageLoading,
  notFoundComponent: () => <p>This application can't be found.</p>,
  component: ReviewPage,
});

function ReviewPage() {
  const { applicationId } = Route.useParams();
  const { data: application } = useSuspenseQuery(reviewQuery(applicationId));
  const review = useServerFn(reviewApplication);
  const saveReading = useServerFn(saveReviewerReading);
  const queryClient = useQueryClient();
  if (!application) return <p>This application can't be found.</p>;
  return (
    <ReviewApplicationView
      application={application}
      onReview={async (input) => {
        await review({ data: { applicationId, ...input } });
        await queryClient.invalidateQueries();
      }}
      onReadAgain={async (document, onProgress) => {
        if (!document.url) throw new Error("This document's file can't be opened right now.");
        const response = await fetch(document.url);
        if (!response.ok) throw new Error("This document's link has expired. Reload the page and try again.");
        const analysis = await readDocument(await response.blob(), onProgress);
        await saveReading({ data: { applicationId, documentId: document.id, analysis } });
        await queryClient.invalidateQueries({ queryKey: ["review"] });
      }}
    />
  );
}
