import { useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { ErrorState, PageLoading } from "@/components/kyc/states";
import { ReviewDeskView, type ReviewFilters } from "@/components/views/review-desk";
import { errorMessage } from "@/lib/error-message";
import { reviewListQuery, reviewStatsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/review/")({
  validateSearch: z.object({
    q: z.string().default("").catch(""),
    status: z.string().default("").catch(""),
    page: z.number().int().default(1).catch(1),
  }),
  head: () => ({ meta: [{ title: "Review desk | KYCFlow AI" }] }),
  component: ReviewDeskPage,
});

function ReviewDeskPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const stats = useQuery(reviewStatsQuery);
  const list = useQuery({ ...reviewListQuery(search), placeholderData: keepPreviousData });
  const onFilter = useCallback((filters: ReviewFilters) => void navigate({ to: ".", search: filters, replace: true }), [navigate]);
  const error = stats.error ?? list.error;
  if (error) return <ErrorState message={errorMessage(error)} onRetry={() => void Promise.all([stats.refetch(), list.refetch()])} />;
  if (!stats.data || !list.data) return <PageLoading />;
  return <ReviewDeskView stats={stats.data} list={list.data} filters={search} updating={list.isPlaceholderData} onFilter={onFilter} />;
}
