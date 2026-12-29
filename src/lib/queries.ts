import { queryOptions } from "@tanstack/react-query";
import { getAccount, getApplicationForReview, getMyApplication, getReviewStats, listApplicationsForReview, listMyApplications } from "./applications.functions";

export const accountQuery = queryOptions({ queryKey: ["account"], queryFn: () => getAccount() });
export const myApplicationsQuery = queryOptions({ queryKey: ["my-applications"], queryFn: () => listMyApplications() });
export const myApplicationQuery = (id: string) =>
  queryOptions({ queryKey: ["my-applications", id], queryFn: () => getMyApplication({ data: { id } }) });
export const reviewStatsQuery = queryOptions({ queryKey: ["review", "stats"], queryFn: () => getReviewStats() });
export const reviewListQuery = (filters: { q: string; status: string; page: number }) =>
  queryOptions({ queryKey: ["review", "list", filters], queryFn: () => listApplicationsForReview({ data: filters }) });
export const reviewQuery = (id: string) =>
  queryOptions({ queryKey: ["review", "application", id], queryFn: () => getApplicationForReview({ data: { id } }) });
