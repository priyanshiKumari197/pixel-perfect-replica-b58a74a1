import { createFileRoute, notFound } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageLoading } from "@/components/kyc/states";
import { MyApplicationView } from "@/components/views/my-application";
import { submitDocument } from "@/lib/applications.functions";
import { myApplicationQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/applications/$applicationId")({
  head: () => ({ meta: [{ title: "Application | KYCFlow AI" }] }),
  loader: async ({ context, params }) => {
    if (!(await context.queryClient.ensureQueryData(myApplicationQuery(params.applicationId)))) throw notFound();
  },
  pendingComponent: PageLoading,
  notFoundComponent: () => <p>This application can't be found.</p>,
  component: MyApplicationPage,
});

function MyApplicationPage() {
  const { applicationId } = Route.useParams();
  const { data: application } = useSuspenseQuery(myApplicationQuery(applicationId));
  const submit = useServerFn(submitDocument);
  const queryClient = useQueryClient();
  if (!application) return <p>This application can't be found.</p>;
  return (
    <MyApplicationView
      application={application}
      onSubmit={async ({ file, documentType, analysis }) => {
        const data = new FormData();
        data.set("file", file);
        data.set("applicationId", applicationId);
        data.set("documentType", documentType);
        data.set("confirmed", "yes");
        data.set("analysis", JSON.stringify(analysis));
        await submit({ data });
        await queryClient.invalidateQueries();
      }}
    />
  );
}
