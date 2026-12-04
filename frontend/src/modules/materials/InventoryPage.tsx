"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpDown, Edit3, Layers, Plus, Search, Trash2 } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassModal } from "@/components/ui/GlassModal";
import { useDrawer } from "@/core/state/drawer-context";
import { useAuth } from "@/modules/auth/auth-context";
import { useToast } from "@/core/state/toast-context";
import { formatNowDdmmyyHhmm } from "@/core/utils/datetime";
import { MaterialComboInput } from "./MaterialComboInput";
import * as materialsApi from "./api";
import * as transactionsApi from "@/modules/transactions/api";
import * as usersApi from "@/modules/users/api";
import type { CategorySummary, MaterialOut } from "./types";
import type { TransactionOut } from "@/modules/transactions/types";
import type { UserOut } from "@/modules/users/types";

interface BulkInRow {
  key: number;
  item_id: number | null;
  quantity: string;
  remarks: string;
}

export function InventoryPage() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get("search") || "";

  const { openDrawer, refreshTick, triggerRefresh } = useDrawer();
  const { user, hasPermission } = useAuth();
  const { pushToast } = useToast();

  const [viewTab, setViewTab] = useState<"materials" | "in_history" | "out_history">("materials");
  const [materials, setMaterials] = useState<MaterialOut[]>([]);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [alerts, setAlerts] = useState<MaterialOut[]>([]);
  const [historyRows, setHistoryRows] = useState<TransactionOut[]>([]);
  const [users, setUsers] = useState<UserOut[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchText, setSearchText] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "in_stock" | "low" | "zero">("all");
  const [sortBy, setSortBy] = useState<"item_id" | "category">("item_id");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [alertIndex, setAlertIndex] = useState(0);

  // Edit existing material modal
  const [editItem, setEditItem] = useState<MaterialOut | null>(null);
  const [editForm, setEditForm] = useState({
    item_name: "",
    item_description: "",
    category: "",
    subcategory: "",
    unit: "pcs",
    minimum_stock: "0",
    supplier: "",
  });

  // Bulk "Update Materials" Modal (Scalable incrementing rows -> Batch IN)
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkDate, setBulkDate] = useState("");
  const [bulkIssuer, setBulkIssuer] = useState("admin");
  const [bulkRemarks, setBulkRemarks] = useState("");
  const [bulkRows, setBulkRows] = useState<BulkInRow[]>([
    { key: 1, item_id: null, quantity: "10", remarks: "" },
  ]);
  const [bulkSaving, setBulkSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      materialsApi.fetchMaterials({ limit: 1000 }),
      materialsApi.fetchCategories(),
      materialsApi.fetchMaterialAlerts(),
      transactionsApi.fetchTransactions({ limit: 400 }),
      usersApi.fetchUsers({ active_only: true }),
    ])
      .then(([mats, cats, al, txs, usrs]) => {
        if (!active) return;
        setMaterials(mats);
        setCategories(cats);
        setAlerts(al.low_stock_items);
        setHistoryRows(txs);
        setUsers(usrs);
        if (user?.username) setBulkIssuer(user.username);
        else if (usrs.length > 0) setBulkIssuer(usrs[0].username);
      })
      .catch((err) => {
        if (active) pushToast("red", "Failed to load inventory", err instanceof Error ? err.message : "Error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pushToast, user, refreshTick]);

  useEffect(() => {
    if (alerts.length <= 1) return;
    const t = setInterval(() => setAlertIndex((i) => (i + 1) % alerts.length), 3200);
    return () => clearInterval(t);
  }, [alerts.length]);

  const filteredMaterials = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = materials.filter((m) => {
      if (selectedCategory && m.category !== selectedCategory) return false;
      if (stockFilter === "zero" && m.available_stock > 0) return false;
      if (stockFilter === "low" && m.available_stock > m.minimum_stock) return false;
      if (stockFilter === "in_stock" && m.available_stock <= 0) return false;
      if (!q) return true;
      return (
        String(m.item_id).includes(q) ||
        m.item_name.toLowerCase().includes(q) ||
        (m.item_description || "").toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        (m.subcategory || "").toLowerCase().includes(q) ||
        (m.supplier || "").toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === "item_id") {
        cmp = a.item_id - b.item_id;
      } else {
        cmp = a.category.localeCompare(b.category) || a.item_id - b.item_id;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [materials, searchText, selectedCategory, stockFilter, sortBy, sortDir]);

  const activeAlert = alerts[alertIndex % Math.max(1, alerts.length)] || null;

  function openEditModal(m: MaterialOut) {
    setEditItem(m);
    setEditForm({
      item_name: m.item_name,
      item_description: m.item_description || "",
      category: m.category,
      subcategory: m.subcategory || "",
      unit: m.unit,
      minimum_stock: String(m.minimum_stock),
      supplier: m.supplier || "",
    });
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editItem) return;
    try {
      await materialsApi.updateMaterial(editItem.item_id, {
        item_name: editForm.item_name,
        item_description: editForm.item_description || null,
        category: editForm.category,
        subcategory: editForm.subcategory || null,
        unit: editForm.unit,
        minimum_stock: Number(editForm.minimum_stock) || 0,
        supplier: editForm.supplier || null,
      });
      pushToast("mint", `Updated material #${editItem.item_id}`);
      setEditItem(null);
      triggerRefresh();
    } catch (err) {
      pushToast("red", "Update failed", err instanceof Error ? err.message : "Error");
    }
  }

  async function handleBulkInSubmit(e: React.FormEvent) {
    e.preventDefault();
    const valid = bulkRows.filter((r) => r.item_id && Number(r.quantity) > 0);
    if (valid.length === 0) {
      pushToast("red", "Select at least one item and valid quantity");
      return;
    }
    setBulkSaving(true);
    try {
      const committed = await transactionsApi.createBatchIn({
        items: valid.map((r) => ({
          item_id: Number(r.item_id),
          quantity: Number(r.quantity),
          remarks: r.remarks || null,
        })),
        transaction_date: bulkDate,
        issuer_id: bulkIssuer,
        remarks: bulkRemarks || null,
      });
      pushToast("mint", `Added stock to ${committed.length} materials`);
      setBulkOpen(false);
      setBulkRows([{ key: 1, item_id: null, quantity: "10", remarks: "" }]);
      triggerRefresh();
    } catch (err) {
      pushToast("red", "Bulk update failed", err instanceof Error ? err.message : "Error");
    } finally {
      setBulkSaving(false);
    }
  }

  const shownHistory = useMemo(
    () =>
      historyRows.filter((tx) =>
        viewTab === "in_history" ? tx.transaction_type === "IN" : tx.transaction_type === "OUT"
      ),
    [historyRows, viewTab]
  );

  return (
    <div className="space-y-4">
      {/* Top Action Header */}
      <GlassCard hoverable={false} className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#F9FAFB]">Inventory Master</h1>
            <p className="text-xs text-[#9CA3AF]">
              Complete materials catalog ({materials.length} items) · Sortable by Item ID &amp; Category
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!hasPermission("materials:create")}
              onClick={() => openDrawer({ type: "add-material" })}
              className="btn-snap px-4 py-2 rounded-xl bg-[#10B981] text-[#0D1117] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4" /> Add New Material
            </button>

            <button
              type="button"
              disabled={!hasPermission("stock:in")}
              onClick={() => {
                setBulkDate(formatNowDdmmyyHhmm());
                setBulkOpen(true);
              }}
              className="btn-snap px-4 py-2 rounded-xl border border-[#10B981]/50 bg-[#10B981]/15 text-[#34D399] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Layers className="w-4 h-4" /> Update Materials
            </button>
          </div>
        </div>

        {/* Non-interactive Rotating Alert Chip + View Tabs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-5 glass-chip-static rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <span className="text-[#9CA3AF] shrink-0">Alerts:</span>
            <span className={`font-semibold truncate ${activeAlert ? "text-[#FB7185]" : "text-[#F9FAFB]"}`}>
              {activeAlert
                ? activeAlert.available_stock <= 0
                  ? `Zero Stock: #${activeAlert.item_id} ${activeAlert.item_name}`
                  : `Low Stock: #${activeAlert.item_id} ${activeAlert.item_name} (${activeAlert.available_stock})`
                : "All Stock Healthy"}
            </span>
          </div>

          <div className="lg:col-span-7 flex flex-wrap justify-start lg:justify-end gap-2 text-xs">
            {(
              [
                ["materials", "Materials List"],
                ["in_history", "IN History"],
                ["out_history", "OUT History"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setViewTab(key)}
                className={`btn-snap px-3.5 py-2 rounded-xl border font-semibold cursor-pointer ${
                  viewTab === key
                    ? "border-[#10B981] bg-[#10B981]/20 text-[#34D399]"
                    : "border-white/15 bg-white/5 text-[#D1D5DB]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </GlassCard>

      {viewTab === "materials" ? (
        <GlassCard hoverable={false} className="p-4 space-y-3">
          {/* Interactive Search, Selection Window Filters, and Sort Controls */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs">
            <div className="md:col-span-5 flex items-center rounded-xl border border-white/15 bg-[#0D1117]/80 px-3 py-2 focus-within:border-[#10B981]">
              <Search className="w-4 h-4 text-[#9CA3AF] mr-2 shrink-0" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Type to live-filter & sort (item_id, name, desc, category, supplier)..."
                className="flex-1 bg-transparent text-[#F9FAFB] placeholder-[#6B7280] outline-none min-w-0"
              />
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="md:col-span-3 px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/85 text-[#F9FAFB] outline-none focus:border-[#10B981]"
            >
              <option value="">All Categories ({categories.length})</option>
              {categories.map((c) => (
                <option key={c.category} value={c.category}>
                  {c.category} ({c.item_count})
                </option>
              ))}
            </select>

            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as typeof stockFilter)}
              className="md:col-span-2 px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/85 text-[#F9FAFB] outline-none focus:border-[#10B981]"
            >
              <option value="all">All Stock</option>
              <option value="in_stock">In Stock</option>
              <option value="low">Low Stock Alert</option>
              <option value="zero">Zero Stock</option>
            </select>

            <button
              type="button"
              onClick={() => {
                if (sortBy === "item_id") {
                  if (sortDir === "asc") setSortDir("desc");
                  else {
                    setSortBy("category");
                    setSortDir("asc");
                  }
                } else {
                  if (sortDir === "asc") setSortDir("desc");
                  else {
                    setSortBy("item_id");
                    setSortDir("asc");
                  }
                }
              }}
              className="md:col-span-2 btn-snap px-3 py-2 rounded-xl border border-white/15 bg-white/5 text-[#D1D5DB] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-[#34D399]" />
              <span>
                Sort: {sortBy === "item_id" ? "ID" : "Cat"} ({sortDir.toUpperCase()})
              </span>
            </button>
          </div>

          {/* Fixed-Height Scrollable Table Window */}
          <div className="rounded-xl border border-white/10 overflow-hidden">
            <div className="max-h-[470px] overflow-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-[#141922] text-[#9CA3AF] border-b border-white/10">
                  <tr>
                    <th
                      onClick={() => {
                        setSortBy("item_id");
                        setSortDir((d) => (sortBy === "item_id" && d === "asc" ? "desc" : "asc"));
                      }}
                      className="px-3 py-2.5 font-semibold cursor-pointer hover:text-[#34D399]"
                    >
                      Item ID
                    </th>
                    <th className="px-3 py-2.5 font-semibold">Item Name &amp; Description</th>
                    <th
                      onClick={() => {
                        setSortBy("category");
                        setSortDir((d) => (sortBy === "category" && d === "asc" ? "desc" : "asc"));
                      }}
                      className="px-3 py-2.5 font-semibold cursor-pointer hover:text-[#34D399]"
                    >
                      Category / Subcategory
                    </th>
                    <th className="px-3 py-2.5 font-semibold text-right">Available (Min)</th>
                    <th className="px-3 py-2.5 font-semibold">Supplier</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-[#9CA3AF]">
                        Loading materials...
                      </td>
                    </tr>
                  ) : filteredMaterials.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-[#9CA3AF]">
                        No materials match current selection window.
                      </td>
                    </tr>
                  ) : (
                    filteredMaterials.map((m) => {
                      const isZero = m.available_stock <= 0;
                      const isLow = m.available_stock <= m.minimum_stock;
                      return (
                        <tr key={m.item_id} className="glass-row-hover">
                          <td className="px-3 py-2.5 font-mono text-[#34D399]">#{m.item_id}</td>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-[#F9FAFB]">{m.item_name}</div>
                            {m.item_description && (
                              <div className="text-[11px] text-[#9CA3AF] truncate max-w-xs">
                                {m.item_description}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-[#D1D5DB]">
                            {m.category}
                            {m.subcategory ? ` / ${m.subcategory}` : ""}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono">
                            <span
                              className={
                                isZero
                                  ? "text-[#FB7185] font-bold"
                                  : isLow
                                    ? "text-[#F9FAFB] font-semibold"
                                    : "text-[#34D399] font-semibold"
                              }
                            >
                              {m.available_stock} {m.unit}
                            </span>
                            <span className="text-[#9CA3AF] ml-1">({m.minimum_stock})</span>
                          </td>
                          <td className="px-3 py-2.5 text-[#D1D5DB]">{m.supplier || "—"}</td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1.5">
                            <button
                              type="button"
                              disabled={!hasPermission("stock:in")}
                              onClick={() => openDrawer({ type: "quick-stock", mode: "IN", itemId: m.item_id })}
                              className="px-2 py-1 rounded bg-[#10B981]/15 text-[#34D399] font-semibold cursor-pointer disabled:opacity-35"
                            >
                              +IN
                            </button>
                            <button
                              type="button"
                              disabled={!hasPermission("materials:update")}
                              onClick={() => openEditModal(m)}
                              className="px-2 py-1 rounded bg-white/5 text-[#D1D5DB] hover:text-[#F9FAFB] cursor-pointer disabled:opacity-35"
                              title="Edit material"
                            >
                              <Edit3 className="w-3.5 h-3.5 inline" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="text-xs text-[#9CA3AF]">
            Showing <strong className="text-[#F9FAFB]">{filteredMaterials.length}</strong> of{" "}
            {materials.length} items inside scroll window.
          </div>
        </GlassCard>
      ) : (
        <GlassCard hoverable={false} className="p-4 space-y-3">
          <div className="rounded-xl border border-white/10 overflow-hidden">
            <div className="max-h-[470px] overflow-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-[#141922] text-[#9CA3AF] border-b border-white/10">
                  <tr>
                    <th className="px-3 py-2.5">Tx ID</th>
                    <th className="px-3 py-2.5">Date &amp; Time</th>
                    <th className="px-3 py-2.5">User</th>
                    <th className="px-3 py-2.5">Item</th>
                    <th className="px-3 py-2.5 text-right">Qty</th>
                    <th className="px-3 py-2.5">Supplier / Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {shownHistory.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-[#9CA3AF]">
                        No {viewTab === "in_history" ? "IN" : "OUT"} transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    shownHistory.map((tx) => (
                      <tr key={tx.transaction_id} className="glass-row-hover">
                        <td className="px-3 py-2.5 font-mono text-[#34D399]">#{tx.transaction_id}</td>
                        <td className="px-3 py-2.5 font-mono text-[#D1D5DB]">{tx.transaction_date}</td>
                        <td className="px-3 py-2.5 text-[#F9FAFB] font-medium">{tx.issuer_id}</td>
                        <td className="px-3 py-2.5 text-[#D1D5DB]">
                          #{tx.item_id} · {tx.item_name}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[#F9FAFB]">
                          {tx.quantity} {tx.unit}
                        </td>
                        <td className="px-3 py-2.5 text-[#9CA3AF]">
                          {tx.transaction_type === "IN"
                            ? tx.supplier || tx.remarks || "—"
                            : tx.purpose || tx.remarks || "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </GlassCard>
      )}

      {/* Modal: Update Existing Material Details */}
      <GlassModal
        open={Boolean(editItem)}
        onClose={() => setEditItem(null)}
        title={`Edit Material #${editItem?.item_id ?? ""}`}
        subtitle="Inventory Master"
      >
        <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#9CA3AF] mb-1">Item Name *</label>
              <input
                required
                value={editForm.item_name}
                onChange={(e) => setEditForm({ ...editForm, item_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB] outline-none"
              />
            </div>
            <div>
              <label className="block text-[#9CA3AF] mb-1">Unit *</label>
              <input
                required
                value={editForm.unit}
                onChange={(e) => setEditForm({ ...editForm, unit: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB] outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-[#9CA3AF] mb-1">Description</label>
            <input
              value={editForm.item_description}
              onChange={(e) => setEditForm({ ...editForm, item_description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB] outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#9CA3AF] mb-1">Category *</label>
              <input
                required
                value={editForm.category}
                onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB] outline-none"
              />
            </div>
            <div>
              <label className="block text-[#9CA3AF] mb-1">Subcategory</label>
              <input
                value={editForm.subcategory}
                onChange={(e) => setEditForm({ ...editForm, subcategory: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB] outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#9CA3AF] mb-1">Min Stock Alert</label>
              <input
                type="number"
                min="0"
                step="any"
                value={editForm.minimum_stock}
                onChange={(e) => setEditForm({ ...editForm, minimum_stock: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB] outline-none"
              />
            </div>
            <div>
              <label className="block text-[#9CA3AF] mb-1">Supplier</label>
              <input
                value={editForm.supplier}
                onChange={(e) => setEditForm({ ...editForm, supplier: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB] outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => setEditItem(null)}
              className="px-4 py-2 rounded-xl border border-white/15 text-[#D1D5DB] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#10B981] text-[#0D1117] font-bold cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </form>
      </GlassModal>

      {/* Modal: Update Materials (Bulk Scalable Stock IN Rows) */}
      <GlassModal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Update Materials — Add Quantities"
        subtitle="Incrementing Bulk Stock IN"
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleBulkInSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[#9CA3AF] mb-1">User *</label>
              <select
                value={bulkIssuer}
                onChange={(e) => setBulkIssuer(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/85 text-[#F9FAFB]"
              >
                {users.map((u) => (
                  <option key={u.user_id} value={u.username}>
                    {u.username}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#9CA3AF] mb-1">Date &amp; Time (DD/MM/YY HH:MM)</label>
              <input
                required
                value={bulkDate}
                onChange={(e) => setBulkDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 font-mono text-[#F9FAFB]"
              />
            </div>
            <div>
              <label className="block text-[#9CA3AF] mb-1">Batch Remarks</label>
              <input
                value={bulkRemarks}
                onChange={(e) => setBulkRemarks(e.target.value)}
                placeholder="e.g. PO-2026-12"
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB]"
              />
            </div>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {bulkRows.map((row, idx) => {
              const mat = materials.find((m) => m.item_id === row.item_id) || null;
              return (
                <div
                  key={row.key}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-xl border border-white/10 bg-white/[0.03]"
                >
                  <div className="sm:col-span-1 font-mono text-[#9CA3AF]">#{idx + 1}</div>
                  <div className="sm:col-span-5">
                    <MaterialComboInput
                      materials={materials}
                      valueItemId={row.item_id}
                      onSelect={(selected) =>
                        setBulkRows((prev) =>
                          prev.map((r) => (r.key === row.key ? { ...r, item_id: selected.item_id } : r))
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-2 font-mono text-[#9CA3AF]">
                    {mat ? `Curr: ${mat.available_stock} ${mat.unit}` : "Curr: —"}
                  </div>
                  <div className="sm:col-span-3">
                    <input
                      type="number"
                      min="0.001"
                      step="any"
                      required
                      value={row.quantity}
                      onChange={(e) =>
                        setBulkRows((prev) =>
                          prev.map((r) => (r.key === row.key ? { ...r, quantity: e.target.value } : r))
                        )
                      }
                      placeholder="+ Qty"
                      className="w-full px-2.5 py-1.5 rounded-xl border border-white/15 bg-[#0D1117]/80 font-mono text-[#F9FAFB]"
                    />
                  </div>
                  <div className="sm:col-span-1 text-right">
                    <button
                      type="button"
                      disabled={bulkRows.length <= 1}
                      onClick={() =>
                        setBulkRows((prev) => prev.filter((r) => r.key !== row.key))
                      }
                      className="p-1.5 text-[#FB7185] disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() =>
                setBulkRows((prev) => [
                  ...prev,
                  { key: Date.now() + prev.length, item_id: null, quantity: "10", remarks: "" },
                ])
              }
              className="btn-snap px-3.5 py-2 rounded-xl border border-white/15 bg-white/5 text-[#34D399] font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Row
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="px-4 py-2 rounded-xl border border-white/15 text-[#D1D5DB] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={bulkSaving}
                className="btn-snap px-4 py-2 rounded-xl bg-[#10B981] text-[#0D1117] font-bold cursor-pointer disabled:opacity-50"
              >
                {bulkSaving ? "Updating..." : "Add All Quantities"}
              </button>
            </div>
          </div>
        </form>
      </GlassModal>
    </div>
  );
}
