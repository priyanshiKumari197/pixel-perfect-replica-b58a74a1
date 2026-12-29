import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Search, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/kyc/panel";
import { EmptyState } from "@/components/kyc/states";
import { StatusBadge } from "@/components/kyc/status-badge";
import { ACCOUNT_LABELS, formatDate } from "@/lib/kyc/labels";
import type { ApplicationStats, ApplicationSummary } from "@/lib/kyc/types";
import { cn } from "@/lib/utils";

export interface ReviewFilters {
  q: string;
  status: string;
  page: number;
}
interface ReviewDeskProps {
  stats: ApplicationStats;
  list: { rows: ApplicationSummary[]; total: number; page: number; pages: number };
  filters: ReviewFilters;
  updating: boolean;
  onFilter: (filters: ReviewFilters) => void;
}

const TOTALS: { key: keyof ApplicationStats; status: string; label: string }[] = [
  { key: "total", status: "", label: "All applications" },
  { key: "pending", status: "pending", label: "Pending" },
  { key: "approved", status: "approved", label: "Approved" },
  { key: "rejected", status: "rejected", label: "Rejected" },
  { key: "resubmission_requested", status: "resubmission_requested", label: "New document requested" },
];

export function ReviewDeskView({ stats, list, filters, updating, onFilter }: ReviewDeskProps) {
  const [term, setTerm] = useState(filters.q);
  useEffect(() => setTerm(filters.q), [filters.q]);
  useEffect(() => {
    if (term.trim() === filters.q) return;
    const timer = setTimeout(() => onFilter({ ...filters, q: term.trim(), page: 1 }), 300);
    return () => clearTimeout(timer);
  }, [term, filters, onFilter]);

  const filtered = Boolean(filters.q || filters.status);
  return (
    <>
      <PageHeader title="Review desk" description={stats.pending === 1 ? "1 application is waiting for a decision." : `${stats.pending} applications are waiting for a decision.`} />

      <div role="group" aria-label="Filter by status" className="mt-6 grid grid-cols-2 overflow-hidden rounded-lg border bg-border shadow-panel [gap:1px] sm:grid-cols-3 lg:grid-cols-5">
        {TOTALS.map((total) => {
          const active = filters.status === total.status;
          return (
            <button
              key={total.key}
              type="button"
              aria-pressed={active}
              onClick={() => onFilter({ ...filters, status: total.status, page: 1 })}
              className={cn(
                "cursor-pointer bg-card px-5 py-4 text-left transition-colors first:col-span-2 hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:first:col-span-1",
                active && "bg-primary-soft shadow-[inset_0_-3px_0_var(--primary)]",
              )}
            >
              <span className="block text-3xl font-semibold tabular-nums">{stats[total.key]}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{total.label}</span>
            </button>
          );
        })}
      </div>

      <section className="mt-6 rounded-lg border bg-card shadow-panel" aria-busy={updating}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-3 size-4 text-muted-foreground" aria-hidden="true" />
            <Input value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Name, email or reference" aria-label="Search applications" className="pl-9" />
          </div>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {list.total === 1 ? "1 application" : `${list.total} applications`}
          </p>
        </div>

        {list.rows.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title={filtered ? "No matching applications" : "No applications yet"}
            text={filtered ? "Try another name or status." : "Applications appear here once a customer submits a document."}
            action={
              filtered && (
                <Button variant="outline" onClick={() => onFilter({ q: "", status: "", page: 1 })}>
                  Clear filters
                </Button>
              )
            }
          />
        ) : (
          <div className={cn("transition-opacity", updating && "opacity-60")}>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-5">Customer</TableHead>
                  <TableHead className="hidden md:table-cell">Reference</TableHead>
                  <TableHead className="hidden lg:table-cell">Account</TableHead>
                  <TableHead className="hidden sm:table-cell">Submitted</TableHead>
                  <TableHead className="pr-5">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.rows.map((row) => (
                  <TableRow key={row.id} className="relative">
                    <TableCell className="px-5 py-3.5">
                      <Link
                        to="/review/$applicationId"
                        params={{ applicationId: row.id }}
                        className="font-medium after:absolute after:inset-0 focus-visible:outline-hidden focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
                      >
                        {row.fullName}
                      </Link>
                      <span className="block max-w-44 truncate text-muted-foreground sm:max-w-none">{row.email}</span>
                    </TableCell>
                    <TableCell className="hidden font-mono md:table-cell">{row.reference}</TableCell>
                    <TableCell className="hidden lg:table-cell">{ACCOUNT_LABELS[row.accountType]}</TableCell>
                    <TableCell className="hidden whitespace-nowrap sm:table-cell">{formatDate(row.submittedAt)}</TableCell>
                    <TableCell className="pr-5">
                      <StatusBadge status={row.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {list.pages > 1 && (
          <div className="flex items-center justify-between border-t px-5 py-3">
            <Button variant="outline" size="sm" disabled={list.page <= 1} onClick={() => onFilter({ ...filters, page: list.page - 1 })}>
              <ChevronLeft aria-hidden="true" />
              Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {list.page} of {list.pages}
            </span>
            <Button variant="outline" size="sm" disabled={list.page >= list.pages} onClick={() => onFilter({ ...filters, page: list.page + 1 })}>
              Next
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        )}
      </section>
    </>
  );
}
