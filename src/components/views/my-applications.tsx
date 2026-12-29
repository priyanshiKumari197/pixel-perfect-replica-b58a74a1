import { Link } from "@tanstack/react-router";
import { ChevronRight, FilePlus2, FileStack } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/kyc/panel";
import { EmptyState } from "@/components/kyc/states";
import { StatusBadge } from "@/components/kyc/status-badge";
import { ACCOUNT_LABELS, formatDate } from "@/lib/kyc/labels";
import type { ApplicationSummary } from "@/lib/kyc/types";

const NewApplication = () => (
  <Button asChild>
    <Link to="/applications/new">
      <FilePlus2 aria-hidden="true" />
      New application
    </Link>
  </Button>
);

export function MyApplicationsView({ applications }: { applications: ApplicationSummary[] }) {
  if (applications.length === 0) {
    return (
      <>
        <PageHeader title="My applications" />
        <div className="mt-6 rounded-lg border shadow-panel">
          <EmptyState icon={FileStack} title="No applications yet" text="Enter a few invented details, then add a sample document." action={<NewApplication />} />
        </div>
      </>
    );
  }
  return (
    <>
      <PageHeader title="My applications" action={<NewApplication />} />
      <ul className="mt-6 divide-y rounded-lg border bg-card shadow-panel">
        {applications.map((item) => (
          <li key={item.id}>
            <Link
              to="/applications/$applicationId"
              params={{ applicationId: item.id }}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:grid-cols-[minmax(0,1fr)_auto_auto]"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{ACCOUNT_LABELS[item.accountType]}</span>
                <span className="block truncate text-sm text-muted-foreground">
                  {item.fullName}, <span className="font-mono">{item.reference}</span>, started {formatDate(item.createdAt)}
                </span>
              </span>
              <span className="col-start-1 row-start-2 sm:col-start-2 sm:row-start-1">
                <StatusBadge status={item.status} />
              </span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
