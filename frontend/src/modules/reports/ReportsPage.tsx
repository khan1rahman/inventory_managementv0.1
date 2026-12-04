"use client";

import React, { useEffect, useState } from "react";
import { CalendarClock, Download, FileBarChart2, RefreshCw, Trash2 } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { useDrawer } from "@/core/state/drawer-context";
import { useAuth } from "@/modules/auth/auth-context";
import { useToast } from "@/core/state/toast-context";
import { buildYearsList, currentMonthAndYear, MONTHS_LIST, toReportMmyy } from "@/core/utils/datetime";
import * as reportsApi from "./api";
import type { MonthlyReportDetailOut, MonthlyReportSummaryOut } from "./types";

export function ReportsPage() {
  const { refreshTick, triggerRefresh } = useDrawer();
  const { user, hasPermission } = useAuth();
  const { pushToast } = useToast();

  const [selectedMonth, setSelectedMonth] = useState("12");
  const [selectedYear, setSelectedYear] = useState("2026");
  const yearsList = buildYearsList(2026);

  const [savedReports, setSavedReports] = useState<MonthlyReportSummaryOut[]>([]);
  const [activeReport, setActiveReport] = useState<MonthlyReportDetailOut | null>(null);
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    reportsApi
      .fetchSavedReports()
      .then(async (list) => {
        if (!active) return;
        const curr = currentMonthAndYear();
        setSelectedMonth(curr.month);
        setSelectedYear(curr.year);
        setSavedReports(list);
        if (list.length > 0) {
          const latestDetail = await reportsApi.fetchSavedReportDetail(list[0].report_id);
          if (active) setActiveReport(latestDetail);
        } else {
          setActiveReport(null);
        }
      })
      .catch((err) => {
        if (active) pushToast("red", "Failed to load reports", err instanceof Error ? err.message : "Error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pushToast, refreshTick]);

  async function handleGenerate() {
    const mmYy = toReportMmyy(selectedMonth, selectedYear);
    setGenerating(true);
    try {
      const detail = await reportsApi.generateMonthlyReport({
        report_month: mmYy,
        generated_by: user?.username || "admin",
        save: true,
        remarks: `Generated for ${selectedMonth}/${selectedYear}`,
      });
      setActiveReport(detail);
      pushToast("mint", `Generated Monthly Report (${mmYy})`);
      triggerRefresh();
    } catch (err) {
      pushToast("red", "Generate report failed", err instanceof Error ? err.message : "Error");
    } finally {
      setGenerating(false);
    }
  }

  async function handleAutoCheck() {
    try {
      const created = await reportsApi.triggerAutoReportCheck();
      if (created) {
        pushToast("mint", `Auto-generated previous month report (${created.report_month})`);
        triggerRefresh();
      } else {
        pushToast("neutral", "Previous month auto-report already saved");
      }
    } catch (err) {
      pushToast("red", "Auto check failed", err instanceof Error ? err.message : "Error");
    }
  }

  async function handleSelectSaved(reportId: number) {
    try {
      const detail = await reportsApi.fetchSavedReportDetail(reportId);
      setActiveReport(detail);
    } catch (err) {
      pushToast("red", "Could not load report", err instanceof Error ? err.message : "Error");
    }
  }

  async function handleDelete(reportId: number) {
    try {
      await reportsApi.deleteSavedReport(reportId);
      pushToast("mint", `Deleted report #${reportId}`);
      triggerRefresh();
    } catch (err) {
      pushToast("red", "Delete failed", err instanceof Error ? err.message : "Error");
    }
  }

  return (
    <div className="space-y-4">
      {/* Header + Month & Year Selector */}
      <GlassCard hoverable={false} className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#F9FAFB]">Monthly Reports &amp; History</h1>
            <p className="text-xs text-[#9CA3AF]">
              Auto-generated on the 1st day of every month for the previous month, plus manual snapshots
            </p>
          </div>
          <button
            type="button"
            onClick={handleAutoCheck}
            className="btn-snap px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 text-xs text-[#D1D5DB] flex items-center gap-1.5 cursor-pointer"
          >
            <CalendarClock className="w-3.5 h-3.5 text-[#34D399]" /> Verify 1st-of-Month Auto Report
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-white/10 text-xs items-end">
          <div className="sm:col-span-4">
            <label className="block text-[#9CA3AF] mb-1">Month Selector</label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/85 text-[#F9FAFB]"
            >
              {MONTHS_LIST.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-[#9CA3AF] mb-1">Year Selector</label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/85 text-[#F9FAFB]"
            >
              {yearsList.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-5 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!hasPermission("reports:generate") || generating}
              onClick={handleGenerate}
              className="btn-snap px-4 py-2 rounded-xl bg-[#10B981] text-[#0D1117] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${generating ? "animate-spin" : ""}`} />
              Generate Monthly Report ({toReportMmyy(selectedMonth, selectedYear)})
            </button>

            {activeReport?.report_id && (
              <a
                href={reportsApi.getExportUrl(activeReport.report_id, "csv")}
                className="btn-snap px-3.5 py-2 rounded-xl border border-white/15 bg-white/5 text-[#D1D5DB] font-semibold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#34D399]" /> Export CSV
              </a>
            )}
          </div>
        </div>
      </GlassCard>

      {/* Active Monthly Report Table */}
      <GlassCard hoverable={false} className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <FileBarChart2 className="w-4 h-4 text-[#34D399]" />
            <span className="font-bold text-[#F9FAFB]">
              {activeReport
                ? `Report Month: ${activeReport.report_month} (Generated ${activeReport.generated_on} by ${activeReport.generated_by})`
                : "Select or generate a monthly report"}
            </span>
          </div>
          {activeReport && (
            <div className="flex gap-3 font-mono">
              <span className="text-[#34D399]">
                IN Tx: {activeReport.report_data.total_in_transactions}
              </span>
              <span className="text-[#D1D5DB]">
                OUT Tx: {activeReport.report_data.total_out_transactions}
              </span>
              <span className="text-[#FB7185]">
                Out of Stock: {activeReport.report_data.out_of_stock_items_count}
              </span>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-white/10 overflow-hidden">
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-[#141922] text-[#9CA3AF] border-b border-white/10">
                <tr>
                  <th className="px-3 py-2.5">ITEMID</th>
                  <th className="px-3 py-2.5">ITEM</th>
                  <th className="px-3 py-2.5">DESCRIPTION</th>
                  <th className="px-3 py-2.5 text-right">TOTAL IN</th>
                  <th className="px-3 py-2.5 text-right">TOTAL OUT</th>
                  <th className="px-3 py-2.5 text-right">TOTAL IN OUT TRANSACTIONS</th>
                  <th className="px-3 py-2.5 text-right">OUT OF STOCK MATERIAL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-[#9CA3AF]">
                      Loading report...
                    </td>
                  </tr>
                ) : !activeReport || activeReport.report_data.materials.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-[#9CA3AF]">
                      No transactions or low/out-of-stock material entries for this period.
                    </td>
                  </tr>
                ) : (
                  activeReport.report_data.materials.map((row) => {
                    const isOos = row.out_of_stock || row.current_stock <= 0;
                    const totalTx = row.total_transactions || row.in_count + row.out_count;
                    return (
                      <tr key={row.item_id} className="glass-row-hover">
                        <td className="px-3 py-2 font-mono text-[#34D399]">#{row.item_id}</td>
                        <td className="px-3 py-2 font-semibold text-[#F9FAFB]">{row.item_name}</td>
                        <td className="px-3 py-2 text-[#D1D5DB] max-w-xs truncate">
                          {row.item_description || `${row.category}${row.subcategory ? ` / ${row.subcategory}` : ""}`}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-[#34D399]">
                          {row.total_in} {row.unit}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-[#F9FAFB]">
                          {row.total_out} {row.unit}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-[#D1D5DB]">{totalTx}</td>
                        <td className="px-3 py-2 text-right font-mono">
                          {isOos ? (
                            <span className="text-[#FB7185] font-bold">OUT OF STOCK (0)</span>
                          ) : (
                            <span className="text-[#9CA3AF]">
                              {row.current_stock} {row.unit}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </GlassCard>

      {/* Saved Reports History */}
      <GlassCard hoverable={false} className="p-4 space-y-3">
        <h2 className="text-sm font-bold text-[#F9FAFB]">Saved Report History ({savedReports.length})</h2>
        <div className="space-y-2 max-h-56 overflow-y-auto pr-1 text-xs">
          {savedReports.length === 0 ? (
            <p className="text-[#9CA3AF]">No saved monthly reports yet.</p>
          ) : (
            savedReports.map((rep) => {
              const selected = activeReport?.report_id === rep.report_id;
              return (
                <div
                  key={rep.report_id}
                  onClick={() => handleSelectSaved(rep.report_id)}
                  className={`glass-row-hover flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 cursor-pointer ${
                    selected
                      ? "border-[#10B981] bg-[#10B981]/12"
                      : "border-white/10 bg-white/[0.02]"
                  }`}
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-[#34D399]">{rep.report_month}</span>
                    <span className="text-[#F9FAFB] ml-2 font-medium">#{rep.report_id}</span>
                    <span className="text-[#9CA3AF] ml-2">
                      by {rep.generated_by} · {rep.generated_on}
                    </span>
                    {rep.remarks && <span className="text-[#D1D5DB] ml-2">· {rep.remarks}</span>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <a
                      href={reportsApi.getExportUrl(rep.report_id, "json")}
                      className="px-2 py-1 rounded border border-white/15 text-[#D1D5DB] hover:text-[#34D399]"
                    >
                      JSON
                    </a>
                    <button
                      type="button"
                      disabled={!hasPermission("reports:delete")}
                      onClick={() => handleDelete(rep.report_id)}
                      className="p-1 text-[#FB7185] disabled:opacity-30 cursor-pointer"
                      title="Delete report"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </GlassCard>
    </div>
  );
}
