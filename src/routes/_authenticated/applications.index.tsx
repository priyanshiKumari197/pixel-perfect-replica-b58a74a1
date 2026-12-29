import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { MyApplicationsView } from "@/components/views/my-applications";
import { myApplicationsQuery } from "@/lib/queries";
import { PageLoading } from "@/components/kyc/states";

export const Route = createFileRoute("/_authenticated/applications/")({
  head: () => ({ meta: [{ title: "My applications | KYCFlow AI" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(myApplicationsQuery),
  pendingComponent: PageLoading,
  component: MyApplicationsPage,
});

function MyApplicationsPage() {
  const { data } = useSuspenseQuery(myApplicationsQuery);
  return <MyApplicationsView applications={data} />;
}
