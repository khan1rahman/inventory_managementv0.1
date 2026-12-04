import { API_V1_BASE, apiRequest } from "@/core/api/client";
import type { MonthlyReportDetailOut, MonthlyReportSummaryOut } from "./types";

export function fetchSavedReports(reportMonth?: string) {
  const sp = new URLSearchParams();
  if (reportMonth) sp.set("report_month", reportMonth);
  const qs = sp.toString();
  return apiRequest<MonthlyReportSummaryOut[]>(`/reports/monthly${qs ? `?${qs}` : ""}`);
}

export function fetchSavedReportDetail(reportId: number) {
  return apiRequest<MonthlyReportDetailOut>(`/reports/monthly/${reportId}`);
}

export function generateMonthlyReport(payload: {
  report_month: string;
  generated_by: string;
  save: boolean;
  remarks?: string | null;
}) {
  return apiRequest<MonthlyReportDetailOut>("/reports/monthly/generate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function triggerAutoReportCheck() {
  return apiRequest<MonthlyReportDetailOut | null>("/reports/monthly/auto-run", {
    method: "POST",
  });
}

export function deleteSavedReport(reportId: number) {
  return apiRequest<void>(`/reports/monthly/${reportId}`, { method: "DELETE" });
}

export function getExportUrl(reportId: number, format: "csv" | "json"): string {
  return `${API_V1_BASE}/reports/monthly/${reportId}/export?format=${format}`;
}
