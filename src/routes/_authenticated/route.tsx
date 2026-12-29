import { createFileRoute, Outlet, redirect, useNavigate, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/kyc/app-shell";
import { ErrorState } from "@/components/kyc/states";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage } from "@/lib/error-message";
import { accountQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(accountQuery),
  component: SignedInLayout,
  errorComponent: LayoutError,
});

function SignedInLayout() {
  const { data: account } = useSuspenseQuery(accountQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  };
  return (
    <AppShell account={account} onSignOut={() => void signOut()}>
      <Outlet />
    </AppShell>
  );
}

function LayoutError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return <ErrorState message={errorMessage(error)} onRetry={() => void router.invalidate().then(reset)} />;
}
