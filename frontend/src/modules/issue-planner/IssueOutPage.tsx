"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowUpDown, Cpu, Plus, Printer, Trash2 } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { useDrawer } from "@/core/state/drawer-context";
import { useAuth } from "@/modules/auth/auth-context";
import { useToast } from "@/core/state/toast-context";
import { chronoDateValue, formatNowDdmmyyHhmm } from "@/core/utils/datetime";
import { MaterialComboInput } from "@/modules/materials/MaterialComboInput";
import * as materialsApi from "@/modules/materials/api";
import * as productsApi from "@/modules/products/api";
import * as usersApi from "@/modules/users/api";
import * as transactionsApi from "@/modules/transactions/api";
import * as issueApi from "./api";
import type { MaterialOut } from "@/modules/materials/types";
import type { ProductOut } from "@/modules/products/types";
import type { UserOut } from "@/modules/users/types";
import type { TransactionOut } from "@/modules/transactions/types";

interface StagingRow {
  key: number;
  item_id: number | null;
  quantity: string;
  purpose: string;
}

export function IssueOutPage() {
  const { openDrawer, refreshTick, triggerRefresh } = useDrawer();
  const { user, hasPermission } = useAuth();
  const { pushToast } = useToast();

  const [materials, setMaterials] = useState<MaterialOut[]>([]);
  const [products, setProducts] = useState<ProductOut[]>([]);
  const [users, setUsers] = useState<UserOut[]>([]);
  const [outHistory, setOutHistory] = useState<TransactionOut[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedUser, setSelectedUser] = useState("admin");
  const [issueDate, setIssueDate] = useState("");

  // BOM Auto-Staging Helper
  const [bomProductId, setBomProductId] = useState("");
  const [bomProductQty, setBomProductQty] = useState("1");
  const [loadedBomNote, setLoadedBomNote] = useState<string | null>(null);

  const [rows, setRows] = useState<StagingRow[]>([
    { key: 1, item_id: null, quantity: "1", purpose: "rnd" },
  ]);
  const [committing, setCommitting] = useState(false);

  // History sort & filter
  const [historyUserFilter, setHistoryUserFilter] = useState("");
  const [historySortBy, setHistorySortBy] = useState<"date" | "issuer_id">("date");
  const [historySortDir, setHistorySortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    let active = true;
    Promise.all([
      materialsApi.fetchMaterials({ limit: 1000 }),
      productsApi.fetchProducts(),
      usersApi.fetchUsers({ active_only: true }),
      transactionsApi.fetchTransactions({ transaction_type: "OUT", limit: 500 }),
    ])
      .then(([mats, prods, usrs, outs]) => {
        if (!active) return;
        setIssueDate((prev) => prev || formatNowDdmmyyHhmm());
        setMaterials(mats);
        setProducts(prods);
        setUsers(usrs);
        setOutHistory(outs);
        if (user?.username) setSelectedUser(user.username);
        else if (usrs.length > 0) setSelectedUser(usrs[0].username);
        if (prods.length > 0) setBomProductId((prev) => prev || prods[0].product_id);
      })
      .catch((err) => {
        if (active) pushToast("red", "Failed to load Issue Out data", err instanceof Error ? err.message : "Error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pushToast, user, refreshTick]);

  async function handlePrepareFromBom() {
    if (!bomProductId) {
      pushToast("red", "Select a product first");
      return;
    }
    const qty = Number(bomProductQty);
    if (!qty || qty <= 0) {
      pushToast("red", "Enter valid product quantity (> 0)");
      return;
    }
    try {
      const prep = await issueApi.prepareFromBom({
        product_id: bomProductId,
        product_quantity: qty,
      });
      if (prep.items.length === 0) {
        pushToast("red", `No BOM rows found for ${bomProductId}`);
        return;
      }
      setRows(
        prep.items.map((item, i) => ({
          key: Date.now() + i,
          item_id: item.item_id,
          quantity: item.required_quantity !== null ? String(item.required_quantity) : "1",
          purpose: prep.product_id,
        }))
      );
      setLoadedBomNote(
        `Prepared ${prep.items.length} items from latest BOM (${prep.bom_name || "latest"}) × ${prep.product_quantity} ${prep.product_id}`
      );
      pushToast(
        prep.all_ready ? "mint" : "neutral",
        `BOM Staging List Built (${prep.bom_name || "latest"})`,
        prep.all_ready
          ? "All stock quantities sufficient."
          : "Warning: Some items exceed available stock."
      );
    } catch (err) {
      pushToast("red", "BOM preparation failed", err instanceof Error ? err.message : "Error");
    }
  }

  async function handleCommitIssue(e: React.FormEvent) {
    e.preventDefault();
    const valid = rows.filter((r) => r.item_id && Number(r.quantity) > 0);
    if (valid.length === 0) {
      pushToast("red", "Add at least one valid item & quantity");
      return;
    }
    setCommitting(true);
    try {
      const res = await issueApi.commitBatchIssue({
        items: valid.map((r) => ({
          item_id: Number(r.item_id),
          quantity: Number(r.quantity),
          purpose: r.purpose,
        })),
        transaction_date: issueDate,
        issuer_id: selectedUser,
        remarks: loadedBomNote,
      });
      pushToast("mint", `Issued ${res.total_lines} materials`, `Ref: ${res.batch_reference}`);
      setRows([{ key: Date.now(), item_id: null, quantity: "1", purpose: "rnd" }]);
      setLoadedBomNote(null);
      setIssueDate(formatNowDdmmyyHhmm());
      triggerRefresh();
    } catch (err) {
      pushToast("red", "Issue commit failed", err instanceof Error ? err.message : "Error");
    } finally {
      setCommitting(false);
    }
  }

  const sortedHistory = useMemo(() => {
    const filtered = historyUserFilter
      ? outHistory.filter((tx) => tx.issuer_id.toLowerCase() === historyUserFilter.toLowerCase())
      : [...outHistory];

    filtered.sort((a, b) => {
      let cmp = 0;
      if (historySortBy === "date") {
        cmp =
          chronoDateValue(a.transaction_date) - chronoDateValue(b.transaction_date) ||
          a.transaction_id - b.transaction_id;
      } else {
        cmp = a.issuer_id.localeCompare(b.issuer_id) || a.transaction_id - b.transaction_id;
      }
      return historySortDir === "asc" ? cmp : -cmp;
    });
    return filtered;
  }, [outHistory, historyUserFilter, historySortBy, historySortDir]);

  const canIssue = hasPermission("stock:out");

  return (
    <div className="space-y-4">
      {/* Header + BOM Staging Auto-Builder */}
      <GlassCard hoverable={false} className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#F9FAFB]">Material Issue Out</h1>
            <p className="text-xs text-[#9CA3AF]">
              Row-wise material issue staging, BOM quantity multiplier (latest BOM), &amp; printable OUT audit
            </p>
          </div>
          {!canIssue && (
            <span className="px-3 py-1 rounded-xl border border-[#FB7185]/40 bg-[#FB7185]/12 text-xs text-[#FB7185]">
              Read-Only (`stock:out` permission needed to issue)
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-white/10 text-xs items-end">
          <div className="lg:col-span-3">
            <label className="block text-[#9CA3AF] mb-1">Select User *</label>
            <select
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/85 text-[#F9FAFB] outline-none focus:border-[#10B981]"
            >
              {users.map((u) => (
                <option key={u.user_id} value={u.username}>
                  {u.username} {u.full_name ? `(${u.full_name})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label className="block text-[#9CA3AF] mb-1">Date &amp; Time (DD/MM/YY HH:MM)</label>
            <input
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 font-mono text-[#F9FAFB] outline-none focus:border-[#10B981]"
            />
          </div>

          {/* BOM Staging Auto-Builder */}
          <div className="lg:col-span-6 rounded-xl border border-[#10B981]/30 bg-[#10B981]/8 p-2.5 flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-[150px]">
              <label className="block text-[11px] text-[#34D399] font-semibold mb-1">
                Prepare Staging List via Product BOM (Latest Version)
              </label>
              <select
                value={bomProductId}
                onChange={(e) => setBomProductId(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-white/15 bg-[#0D1117]/90 text-[#F9FAFB]"
              >
                <option value="">-- Select Product --</option>
                {products.map((p) => (
                  <option key={p.product_id} value={p.product_id}>
                    {p.product_id} · {p.product_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-24">
              <label className="block text-[11px] text-[#9CA3AF] mb-1">Product Qty</label>
              <input
                type="number"
                min="1"
                step="any"
                value={bomProductQty}
                onChange={(e) => setBomProductQty(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-white/15 bg-[#0D1117]/90 font-mono text-[#F9FAFB]"
              />
            </div>
            <button
              type="button"
              onClick={handlePrepareFromBom}
              className="btn-snap px-3 py-1.5 rounded-lg bg-[#10B981] text-[#0D1117] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Cpu className="w-3.5 h-3.5" /> Prepare from BOM
            </button>
          </div>
        </div>
      </GlassCard>

      {/* Row-Wise Staging Table */}
      <GlassCard hoverable={false} className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#F9FAFB]">
            Issue Staging Table {loadedBomNote ? <span className="text-xs font-normal text-[#34D399] ml-2">({loadedBomNote})</span> : null}
          </h2>
          <button
            type="button"
            onClick={() =>
              setRows((prev) => [
                ...prev,
                { key: Date.now() + prev.length, item_id: null, quantity: "1", purpose: "rnd" },
              ])
            }
            className="btn-snap px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 text-xs text-[#34D399] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Row
          </button>
        </div>

        <form onSubmit={handleCommitIssue} className="space-y-3">
          <div className="rounded-xl border border-white/10 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#141922] text-[#9CA3AF] border-b border-white/10">
                <tr>
                  <th className="px-2.5 py-2">Sr. No</th>
                  <th className="px-2.5 py-2">Item Selection</th>
                  <th className="px-2.5 py-2">Item Description</th>
                  <th className="px-2.5 py-2">Category</th>
                  <th className="px-2.5 py-2">Subcategory</th>
                  <th className="px-2.5 py-2">Qty Issued</th>
                  <th className="px-2.5 py-2 text-right">Qty Available</th>
                  <th className="px-2.5 py-2">Purpose</th>
                  <th className="px-2.5 py-2 text-right">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {rows.map((row, idx) => {
                  const mat = materials.find((m) => m.item_id === row.item_id) || null;
                  const qtyNum = Number(row.quantity) || 0;
                  const insufficient = Boolean(mat && qtyNum > mat.available_stock);
                  return (
                    <tr key={row.key} className="glass-row-hover">
                      <td className="px-2.5 py-2 font-mono text-[#9CA3AF]">{idx + 1}</td>
                      <td className="px-2.5 py-2">
                        <MaterialComboInput
                          materials={materials}
                          valueItemId={row.item_id}
                          onSelect={(selected) =>
                            setRows((prev) =>
                              prev.map((r) =>
                                r.key === row.key ? { ...r, item_id: selected.item_id } : r
                              )
                            )
                          }
                        />
                      </td>
                      <td className="px-2.5 py-2 text-[#D1D5DB] max-w-[180px] truncate">
                        {mat?.item_description || mat?.item_name || "—"}
                      </td>
                      <td className="px-2.5 py-2 text-[#D1D5DB]">{mat?.category || "—"}</td>
                      <td className="px-2.5 py-2 text-[#9CA3AF]">{mat?.subcategory || "—"}</td>
                      <td className="px-2.5 py-2 w-28">
                        <input
                          type="number"
                          min="0.001"
                          step="any"
                          value={row.quantity}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((r) =>
                                r.key === row.key ? { ...r, quantity: e.target.value } : r
                              )
                            )
                          }
                          className={`w-24 px-2 py-1 rounded-lg border bg-[#0D1117]/80 font-mono outline-none ${
                            insufficient
                              ? "border-[#FB7185] text-[#FB7185]"
                              : "border-white/15 text-[#F9FAFB]"
                          }`}
                        />
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono">
                        {mat ? (
                          <span className={insufficient ? "text-[#FB7185] font-bold" : "text-[#34D399]"}>
                            {mat.available_stock} {mat.unit}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-2.5 py-2">
                        <select
                          value={row.purpose}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((r) =>
                                r.key === row.key ? { ...r, purpose: e.target.value } : r
                              )
                            )
                          }
                          className="px-2.5 py-1 rounded-lg border border-white/15 bg-[#0D1117]/85 text-[#F9FAFB]"
                        >
                          <optgroup label="Products">
                            {products.map((p) => (
                              <option key={p.product_id} value={p.product_id}>
                                {p.product_id} · {p.product_name}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="General">
                            <option value="rnd">rnd</option>
                            <option value="other">other</option>
                          </optgroup>
                        </select>
                      </td>
                      <td className="px-2.5 py-2 text-right">
                        <button
                          type="button"
                          disabled={rows.length <= 1}
                          onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}
                          className="p-1 text-[#FB7185] disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!canIssue || committing}
              className="btn-snap px-5 py-2.5 rounded-xl bg-[#10B981] text-[#0D1117] text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {committing ? "Issuing..." : "Issue Listed Materials"}
            </button>
          </div>
        </form>
      </GlassCard>

      {/* Complete OUT History (Sortable by Date & User + Print) */}
      <GlassCard hoverable={false} className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-[#F9FAFB]">
            List of Issued Material ({sortedHistory.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={historyUserFilter}
              onChange={(e) => setHistoryUserFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-white/15 bg-[#0D1117]/85 text-[#F9FAFB]"
            >
              <option value="">All Users</option>
              {users.map((u) => (
                <option key={u.user_id} value={u.username}>
                  {u.username}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                if (historySortBy === "date") {
                  setHistorySortDir((d) => (d === "desc" ? "asc" : "desc"));
                } else {
                  setHistorySortBy("date");
                  setHistorySortDir("desc");
                }
              }}
              className={`btn-snap px-3 py-1.5 rounded-xl border flex items-center gap-1 cursor-pointer ${
                historySortBy === "date"
                  ? "border-[#10B981]/60 bg-[#10B981]/15 text-[#34D399]"
                  : "border-white/15 bg-white/5 text-[#D1D5DB]"
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" /> Date ({historySortBy === "date" ? historySortDir : "—"})
            </button>

            <button
              type="button"
              onClick={() => {
                if (historySortBy === "issuer_id") {
                  setHistorySortDir((d) => (d === "asc" ? "desc" : "asc"));
                } else {
                  setHistorySortBy("issuer_id");
                  setHistorySortDir("asc");
                }
              }}
              className={`btn-snap px-3 py-1.5 rounded-xl border flex items-center gap-1 cursor-pointer ${
                historySortBy === "issuer_id"
                  ? "border-[#10B981]/60 bg-[#10B981]/15 text-[#34D399]"
                  : "border-white/15 bg-white/5 text-[#D1D5DB]"
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" /> User ({historySortBy === "issuer_id" ? historySortDir : "—"})
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 overflow-hidden">
          <div className="max-h-[380px] overflow-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-[#141922] text-[#9CA3AF] border-b border-white/10">
                <tr>
                  <th className="px-2.5 py-2.5">Sr. No</th>
                  <th className="px-2.5 py-2.5">User</th>
                  <th className="px-2.5 py-2.5">Date &amp; Time</th>
                  <th className="px-2.5 py-2.5">Item ID</th>
                  <th className="px-2.5 py-2.5">Item Description</th>
                  <th className="px-2.5 py-2.5">Category</th>
                  <th className="px-2.5 py-2.5">Subcategory</th>
                  <th className="px-2.5 py-2.5 text-right">Qty Issued</th>
                  <th className="px-2.5 py-2.5 text-right">Qty Avail</th>
                  <th className="px-2.5 py-2.5">Purpose</th>
                  <th className="px-2.5 py-2.5 text-right">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {loading ? (
                  <tr>
                    <td colSpan={11} className="px-3 py-6 text-center text-[#9CA3AF]">
                      Loading OUT history...
                    </td>
                  </tr>
                ) : sortedHistory.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-3 py-6 text-center text-[#9CA3AF]">
                      No material issues recorded yet.
                    </td>
                  </tr>
                ) : (
                  sortedHistory.map((tx, idx) => (
                    <tr key={tx.transaction_id} className="glass-row-hover">
                      <td className="px-2.5 py-2 font-mono text-[#9CA3AF]">{idx + 1}</td>
                      <td className="px-2.5 py-2 font-medium text-[#F9FAFB]">{tx.issuer_id}</td>
                      <td className="px-2.5 py-2 font-mono text-[#D1D5DB] whitespace-nowrap">
                        {tx.transaction_date}
                      </td>
                      <td className="px-2.5 py-2 font-mono text-[#34D399]">#{tx.item_id}</td>
                      <td className="px-2.5 py-2 text-[#F9FAFB] max-w-[180px] truncate">
                        {tx.item_description || tx.item_name}
                      </td>
                      <td className="px-2.5 py-2 text-[#D1D5DB]">{tx.category}</td>
                      <td className="px-2.5 py-2 text-[#9CA3AF]">{tx.subcategory || "—"}</td>
                      <td className="px-2.5 py-2 text-right font-mono text-[#F9FAFB]">
                        {tx.quantity} {tx.unit}
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono text-[#D1D5DB]">
                        {tx.available_stock}
                      </td>
                      <td className="px-2.5 py-2 uppercase font-mono text-[#34D399]">
                        {tx.purpose || "—"}
                      </td>
                      <td className="px-2.5 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => openDrawer({ type: "receipt", transactionId: tx.transaction_id })}
                          className="btn-snap px-2 py-1 rounded bg-white/5 border border-white/15 text-[#D1D5DB] hover:border-[#10B981]/50 hover:text-[#34D399] cursor-pointer"
                          title="Print OUT Receipt"
                        >
                          <Printer className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}
