import { apiRequest } from "@/core/api/client";
import type { DashboardSummaryOut, GlobalSearchOut } from "./types";

export function fetchDashboardSummary() {
  return apiRequest<DashboardSummaryOut>("/dashboard/summary?alerts_limit=50");
}

export function fetchGlobalSearch(q: string) {
  const sp = new URLSearchParams({ q, limit: "20" });
  return apiRequest<GlobalSearchOut>(`/dashboard/search?${sp.toString()}`);
}
