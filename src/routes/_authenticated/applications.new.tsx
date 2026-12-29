import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/kyc/panel";
import { RegistrationForm } from "@/components/kyc/registration-form";
import { registerApplication } from "@/lib/applications.functions";

export const Route = createFileRoute("/_authenticated/applications/new")({
  head: () => ({ meta: [{ title: "New application | KYCFlow AI" }] }),
  component: NewApplicationPage,
});

function NewApplicationPage() {
  const register = useServerFn(registerApplication);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return (
    <div className="max-w-3xl">
      <PageHeader title="New application" description="Use invented details only. Never enter Aadhaar or PAN information." />
      <div className="mt-6 rounded-lg border bg-card p-5 shadow-panel sm:p-6">
        <RegistrationForm
          onSubmit={async (input) => {
            const { id } = await register({ data: input });
            await queryClient.invalidateQueries({ queryKey: ["my-applications"] });
            await navigate({ to: "/applications/$applicationId", params: { applicationId: id } });
          }}
        />
      </div>
    </div>
  );
}
