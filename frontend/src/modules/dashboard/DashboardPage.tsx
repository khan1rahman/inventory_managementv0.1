"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ClipboardList,
  Cpu,
  FileBarChart2,
  LogIn,
  Package,
  Plus,
  Printer,
  Shield,
  Users as UsersIcon,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { useDrawer } from "@/core/state/drawer-context";
import { useAuth } from "@/modules/auth/auth-context";
import * as dashboardApi from "./api";
import * as transactionsApi from "@/modules/transactions/api";
import * as usersApi from "@/modules/users/api";
import type { DashboardSummaryOut } from "./types";
import type { TransactionOut } from "@/modules/transactions/types";
import type { UserOut } from "@/modules/users/types";

export function RotatingAlertChip({ summary }: { summary: DashboardSummaryOut | null }) {
  const alerts = summary?.alerts || [];
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (alerts.length <= 1) return;
    const timer = setInterval(() => {
      setIdx((prev) => (prev + 1) % alerts.length);
    }, 3200);
    return () => clearInterval(timer);
  }, [alerts.length]);

  const safeIdx = alerts.length > 0 ? idx % alerts.length : 0;
  const currentAlert = alerts[safeIdx] || null;
  const hasAlerts = Boolean(currentAlert);

  return (
    <div className="glass-chip-static rounded-xl px-4 py-3.5 min-h-[76px] flex flex-col justify-center">
      <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider text-[#9CA3AF]">
        <span>Alerts</span>
        {alerts.length > 0 && (
          <span className="font-mono text-[#FB7185]">
            {safeIdx + 1} / {alerts.length}
          </span>
        )}
      </div>
      <div
        className={`text-sm font-semibold mt-1 leading-snug ${
          hasAlerts ? "text-[#FB7185]" : "text-[#F9FAFB]"
        }`}
      >
        {currentAlert
          ? currentAlert.available_stock <= 0
            ? `Zero Stock: #${currentAlert.item_id} ${currentAlert.item_name}`
            : `Low Stock: #${currentAlert.item_id} ${currentAlert.item_name} (${currentAlert.available_stock} ${currentAlert.unit})`
          : "All Stock Healthy"}
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { openDrawer, refreshTick } = useDrawer();
  const { user, isAuthenticated, isAdmin, hasPermission } = useAuth();

  const [summary, setSummary] = useState<DashboardSummaryOut | null>(null);
  const [recentOuts, setRecentOuts] = useState<TransactionOut[]>([]);
  const [users, setUsers] = useState<UserOut[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      dashboardApi.fetchDashboardSummary(),
      transactionsApi.fetchTransactions({ transaction_type: "OUT", sort_by: "id", sort_order: "desc", limit: 3 }),
      usersApi.fetchUsers(),
    ])
      .then(([dash, outs, usrList]) => {
        if (!active) return;
        setSummary(dash);
        setRecentOuts(outs);
        setUsers(usrList);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshTick]);

  const lastIn = summary?.last_in ?? null;
  const lastOut = summary?.last_out ?? null;

  return (
    <div className="space-y-5">
      {/* [0] HERO CARD (Layer 3) */}
      <GlassCard variant="hero" className="p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#10B981]/15 border border-[#10B981]/35 text-xs font-semibold text-[#34D399]">
              <span>Electronics Inventory Command</span>
              <span className="text-[#9CA3AF]">·</span>
              <span>
                {isAuthenticated && user
                  ? `${user.username} (${isAdmin ? "Admin" : "User"})`
                  : "Read-Only Mode"}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F9FAFB]">
              Live Stock, Multi-BOM Issue &amp; Audit Control
            </h1>
            <p className="text-sm text-[#D1D5DB] max-w-2xl leading-relaxed">
              Manage electronics components, issue production BOM batches, enforce user-level write
              permissions, and archive monthly snapshots cleanly.
            </p>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                disabled={!hasPermission("stock:in")}
                onClick={() => openDrawer({ type: "quick-stock", mode: "IN" })}
                className="btn-snap px-4 py-2 rounded-xl bg-[#10B981] text-[#0D1117] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" /> Quick Stock IN
              </button>

              <Link
                href="/issue-out"
                className="btn-snap px-4 py-2 rounded-xl border border-white/15 bg-white/5 hover:border-[#10B981]/55 text-xs font-semibold text-[#F9FAFB] flex items-center gap-1.5"
              >
                <ClipboardList className="w-4 h-4 text-[#34D399]" /> Prepare Issue OUT
              </Link>

              <button
                type="button"
                onClick={() => openDrawer({ type: "auth" })}
                className="btn-snap px-4 py-2 rounded-xl border border-white/15 bg-white/5 hover:border-[#10B981]/55 text-xs font-semibold text-[#D1D5DB] flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-[#34D399]" />
                {isAuthenticated ? "Master Account" : "Master Login"}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="glass-card glass-card-hover rounded-xl p-3.5">
              <div className="text-xs text-[#9CA3AF]">Total Materials</div>
              <div className="text-2xl font-bold font-mono text-[#F9FAFB] mt-1">
                {loading ? "—" : summary?.total_materials ?? 0}
              </div>
            </div>
            <div className="glass-card glass-card-hover rounded-xl p-3.5">
              <div className="text-xs text-[#9CA3AF]">Products</div>
              <div className="text-2xl font-bold font-mono text-[#34D399] mt-1">
                {loading ? "—" : summary?.total_products ?? 0}
              </div>
            </div>
            <div className="glass-card glass-card-hover rounded-xl p-3.5">
              <div className="text-xs text-[#9CA3AF]">BOM Rows</div>
              <div className="text-2xl font-bold font-mono text-[#F9FAFB] mt-1">
                {loading ? "—" : summary?.total_bom_rows ?? 0}
              </div>
            </div>
            <div className="glass-card glass-card-hover rounded-xl p-3.5">
              <div className="text-xs text-[#9CA3AF]">Users / Issuers</div>
              <div className="text-2xl font-bold font-mono text-[#F9FAFB] mt-1">
                {loading ? "—" : summary?.total_users ?? 0}
              </div>
            </div>
          </div>
        </div>
      </GlassCard>

      {/* SINGLE-ROW UNIFORM NON-INTERACTIVE 3 CHIPS */}
      <section aria-label="Status summary chips" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <RotatingAlertChip summary={summary} />

        <div className="glass-chip-static rounded-xl px-4 py-3.5 min-h-[76px] flex flex-col justify-center">
          <div className="text-[11px] uppercase tracking-wider text-[#9CA3AF]">Last Issued</div>
          <div className="text-sm font-semibold text-[#F9FAFB] mt-1 leading-snug">
            {lastOut ? `${lastOut.issuer_id} · ${lastOut.transaction_date}` : "No issue recorded yet"}
          </div>
        </div>

        <div className="glass-chip-static rounded-xl px-4 py-3.5 min-h-[76px] flex flex-col justify-center">
          <div className="text-[11px] uppercase tracking-wider text-[#9CA3AF]">Last IN</div>
          <div className="text-sm font-semibold text-[#F9FAFB] mt-1 leading-snug">
            {lastIn
              ? `${lastIn.transaction_date} · ${lastIn.supplier || "direct stock"}`
              : "No receipt recorded yet"}
          </div>
        </div>
      </section>

      {/* PURPOSE CARDS (4 in 2x2 Balanced Grid + 1 Full-Width Monthly Reports Bar) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Card 1: Inventory Master */}
        <GlassCard className="p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Package className="w-5 h-5 text-[#34D399]" />
                <h2 className="text-base font-bold text-[#F9FAFB]">Inventory Master</h2>
              </div>
              <span className="text-xs font-mono text-[#9CA3AF]">Page 2</span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                <div className="text-[#9CA3AF]">In Stock</div>
                <div className="text-lg font-bold font-mono text-[#34D399]">
                  {summary?.in_stock_count ?? "—"}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                <div className="text-[#9CA3AF]">Low Alert</div>
                <div className="text-lg font-bold font-mono text-[#F9FAFB]">
                  {summary?.low_stock_count ?? "—"}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                <div className="text-[#9CA3AF]">Zero Stock</div>
                <div
                  className={`text-lg font-bold font-mono ${
                    (summary?.zero_stock_count ?? 0) > 0 ? "text-[#FB7185]" : "text-[#F9FAFB]"
                  }`}
                >
                  {summary?.zero_stock_count ?? "—"}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs">
            <button
              type="button"
              onClick={() => openDrawer({ type: "alerts" })}
              className="text-[#D1D5DB] hover:text-[#34D399] cursor-pointer"
            >
              Inspect Stock Alerts -&gt;
            </button>
            <Link
              href="/inventory"
              className="btn-snap px-3.5 py-1.5 rounded-xl bg-[#10B981]/18 border border-[#10B981]/45 text-[#34D399] font-semibold flex items-center gap-1"
            >
              Open Inventory <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </GlassCard>

        {/* Card 2: Material Issue Out */}
        <GlassCard className="p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ClipboardList className="w-5 h-5 text-[#34D399]" />
                <h2 className="text-base font-bold text-[#F9FAFB]">Material Issue Out</h2>
              </div>
              <span className="text-xs font-mono text-[#9CA3AF]">Page 3</span>
            </div>

            {recentOuts.length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">
                No OUT transactions logged yet. Use BOM staging or row selection on Issue Out.
              </p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {recentOuts.map((tx) => (
                  <div
                    key={tx.transaction_id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                  >
                    <div className="min-w-0 truncate text-[#D1D5DB]">
                      <span className="font-mono text-[#F9FAFB]">#{tx.item_id}</span> {tx.item_name}
                      <span className="text-[#9CA3AF]"> · {tx.issuer_id}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-[#F9FAFB]">
                        -{tx.quantity} {tx.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => openDrawer({ type: "receipt", transactionId: tx.transaction_id })}
                        className="text-[#34D399] hover:text-[#F9FAFB] cursor-pointer"
                        title="Print receipt"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs">
            <span className="text-[#9CA3AF]">Supports BOM quantity multiplier &amp; receipts</span>
            <Link
              href="/issue-out"
              className="btn-snap px-3.5 py-1.5 rounded-xl bg-[#10B981]/18 border border-[#10B981]/45 text-[#34D399] font-semibold flex items-center gap-1"
            >
              Open Issue Out <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </GlassCard>

        {/* Card 3: Products & BOMs */}
        <GlassCard className="p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Cpu className="w-5 h-5 text-[#34D399]" />
                <h2 className="text-base font-bold text-[#F9FAFB]">Products &amp; BOMs</h2>
              </div>
              <span className="text-xs font-mono text-[#9CA3AF]">Page 4</span>
            </div>

            {!summary || summary.products.length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">
                No products created yet. Create sequential DEVICE IDs and multi-BOM revisions.
              </p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {summary.products.slice(0, 3).map((p) => (
                  <div
                    key={p.product_id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                  >
                    <span className="truncate text-[#D1D5DB]">
                      <strong className="font-mono text-[#F9FAFB]">{p.product_id}</strong> ·{" "}
                      {p.product_name}
                    </span>
                    <span className="font-mono text-[#34D399] shrink-0">
                      {p.bom_items_count} rows
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs">
            <span className="text-[#9CA3AF]">Multiple BOMs per product supported</span>
            <Link
              href="/products"
              className="btn-snap px-3.5 py-1.5 rounded-xl bg-[#10B981]/18 border border-[#10B981]/45 text-[#34D399] font-semibold flex items-center gap-1"
            >
              Products &amp; BOMs <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </GlassCard>

        {/* Card 4: Users / Issuers Creation & Deletion */}
        <GlassCard className="p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <UsersIcon className="w-5 h-5 text-[#34D399]" />
                <h2 className="text-base font-bold text-[#F9FAFB]">Users (Issuers) &amp; Access</h2>
              </div>
              <span className="text-xs font-mono text-[#9CA3AF]">{users.length} Users</span>
            </div>

            <div className="space-y-1.5 text-xs max-h-28 overflow-y-auto pr-1">
              {users.slice(0, 4).map((u) => (
                <div
                  key={u.user_id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                >
                  <span className="flex items-center gap-2 text-[#F9FAFB] font-medium truncate">
                    {u.role === "admin" && <Shield className="w-3.5 h-3.5 text-[#34D399]" />}
                    {u.username}
                    {u.full_name ? (
                      <span className="text-[#9CA3AF] font-normal">({u.full_name})</span>
                    ) : null}
                  </span>
                  <span className="font-mono text-[11px] text-[#9CA3AF]">
                    {u.role === "admin" ? "all access" : `${u.permissions.length} perms`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs">
            <span className="text-[#9CA3AF]">Admin manages users &amp; write permissions</span>
            <button
              type="button"
              onClick={() => openDrawer({ type: "users" })}
              className="btn-snap px-3.5 py-1.5 rounded-xl bg-[#10B981] text-[#0D1117] font-bold flex items-center gap-1 cursor-pointer"
            >
              Manage Users Drawer
            </button>
          </div>
        </GlassCard>
      </section>

      {/* Card 5: Bottom Full-Width Monthly Reports Strip */}
      <GlassCard className="p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 flex items-center justify-center text-[#34D399]">
            <FileBarChart2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#F9FAFB]">Monthly Reports &amp; Auto-Archive</h2>
            <p className="text-xs text-[#9CA3AF]">
              {summary?.latest_report
                ? `Latest saved: ${summary.latest_report.report_month} · by ${summary.latest_report.generated_by} (${summary.latest_report.generated_on})`
                : "Auto-generates on the 1st day of every month for the previous month."}
            </p>
          </div>
        </div>
        <Link
          href="/reports"
          className="btn-snap px-4 py-2 rounded-xl bg-[#10B981]/18 border border-[#10B981]/45 text-[#34D399] text-xs font-semibold flex items-center gap-1.5"
        >
          Open Monthly Reports <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </GlassCard>
    </div>
  );
}
