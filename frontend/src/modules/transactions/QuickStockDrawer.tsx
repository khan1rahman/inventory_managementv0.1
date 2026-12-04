"use client";

import React, { useEffect, useState } from "react";
import { GlassDrawer } from "@/components/ui/GlassDrawer";
import { MaterialComboInput } from "@/modules/materials/MaterialComboInput";
import { useAuth } from "@/modules/auth/auth-context";
import { useDrawer } from "@/core/state/drawer-context";
import { useToast } from "@/core/state/toast-context";
import { formatNowDdmmyyHhmm } from "@/core/utils/datetime";
import * as materialsApi from "@/modules/materials/api";
import * as usersApi from "@/modules/users/api";
import * as productsApi from "@/modules/products/api";
import * as txApi from "./api";
import type { MaterialOut } from "@/modules/materials/types";
import type { UserOut } from "@/modules/users/types";
import type { ProductOut } from "@/modules/products/types";

export function QuickStockDrawer({
  open,
  initialMode,
  initialItemId,
  onClose,
}: {
  open: boolean;
  initialMode: "IN" | "OUT";
  initialItemId?: number;
  onClose: () => void;
}) {
  const { user, hasPermission } = useAuth();
  const { openDrawer, triggerRefresh } = useDrawer();
  const { pushToast } = useToast();

  const [mode, setMode] = useState<"IN" | "OUT">(initialMode);
  const [materials, setMaterials] = useState<MaterialOut[]>([]);
  const [users, setUsers] = useState<UserOut[]>([]);
  const [products, setProducts] = useState<ProductOut[]>([]);
  const [itemId, setItemId] = useState<number | null>(initialItemId ?? null);
  const [quantity, setQuantity] = useState("1");
  const [issuerId, setIssuerId] = useState("admin");
  const [txDate, setTxDate] = useState("");
  const [purpose, setPurpose] = useState("rnd");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.all([
      materialsApi.fetchMaterials({ limit: 1000 }),
      usersApi.fetchUsers({ active_only: true }),
      productsApi.fetchProducts(),
    ]).then(([mats, usrs, prods]) => {
      if (!active) return;
      setTxDate((prev) => prev || formatNowDdmmyyHhmm());
      setMaterials(mats);
      setUsers(usrs);
      setProducts(prods);
      if (initialItemId) setItemId(initialItemId);
      else if (mats.length > 0) setItemId((prev) => prev ?? mats[0].item_id);
      if (user?.username) setIssuerId(user.username);
      else if (usrs.length > 0) setIssuerId(usrs[0].username);
    });
    return () => {
      active = false;
    };
  }, [open, initialItemId, user]);

  const selectedMat = materials.find((m) => m.item_id === itemId) || null;
  const permitted = mode === "IN" ? hasPermission("stock:in") : hasPermission("stock:out");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!itemId) {
      pushToast("red", "Please select a material first");
      return;
    }
    setSaving(true);
    try {
      const tx = await txApi.createTransaction({
        item_id: Number(itemId),
        transaction_type: mode,
        transaction_date: txDate,
        issuer_id: issuerId,
        quantity: Number(quantity),
        purpose: mode === "OUT" ? purpose : null,
        remarks: remarks || null,
      });
      pushToast(
        "mint",
        `Stock ${tx.transaction_type} Recorded`,
        `#${tx.item_id} ${tx.item_name} (${tx.quantity} ${tx.unit})`
      );
      setRemarks("");
      triggerRefresh();
      onClose();
    } catch (err) {
      pushToast("red", "Transaction Failed", err instanceof Error ? err.message : "Error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <GlassDrawer
      open={open}
      onClose={onClose}
      title={mode === "IN" ? "Quick Stock IN" : "Quick Material OUT"}
      subtitle="Immutable Ledger Entry"
    >
      <div className="grid grid-cols-2 gap-2.5 text-[14px]">
        <button
          type="button"
          onClick={() => setMode("IN")}
          className={`py-2.5 rounded-xl border font-semibold cursor-pointer transition ${
            mode === "IN"
              ? "border-[#10B981] bg-[#10B981]/20 text-[#34D399]"
              : "border-white/15 bg-white/5 text-[#9CA3AF]"
          }`}
        >
          Stock IN (+)
        </button>
        <button
          type="button"
          onClick={() => setMode("OUT")}
          className={`py-2.5 rounded-xl border font-semibold cursor-pointer transition ${
            mode === "OUT"
              ? "border-[#10B981] bg-[#10B981]/20 text-[#34D399]"
              : "border-white/15 bg-white/5 text-[#9CA3AF]"
          }`}
        >
          Issue OUT (-)
        </button>
      </div>

      {!permitted && (
        <div className="rounded-xl border border-[#FB7185]/40 bg-[#FB7185]/12 p-3.5 text-[14px] text-[#FB7185]">
          Your signed-in account does not have `{mode === "IN" ? "stock:in" : "stock:out"}` permission.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 text-[14px]">
        <div>
          <label className="block text-[14px] font-medium text-[#D1D5DB] mb-1.5">
            Material (Type Name / ID or Browse Dropdown) *
          </label>
          <MaterialComboInput
            size="drawer"
            materials={materials}
            valueItemId={itemId}
            placeholder="Start typing item name, ID, or category..."
            onRequestAddMaterial={() =>
              openDrawer({
                type: "add-material",
                onCreated: (newId) => {
                  openDrawer({ type: "quick-stock", mode, itemId: newId });
                },
              })
            }
            onSelect={(selected) => setItemId(selected.item_id)}
          />
        </div>

        {selectedMat && (
          <div className="glass-card rounded-xl p-3.5 text-[14px] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[#F9FAFB] font-medium truncate">
                {selectedMat.item_description || selectedMat.item_name}
              </div>
              <div className="text-[12px] text-[#9CA3AF]">
                {selectedMat.category}
                {selectedMat.subcategory ? ` / ${selectedMat.subcategory}` : ""}
              </div>
            </div>
            <span className="font-mono font-semibold text-[#34D399] shrink-0">
              Avail: {selectedMat.available_stock} {selectedMat.unit}
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[14px] font-medium text-[#D1D5DB] mb-1.5">Quantity *</label>
            <input
              type="number"
              min="0.001"
              step="any"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[15px] font-mono text-[#F9FAFB] outline-none focus:border-[#10B981]"
            />
          </div>
          <div>
            <label className="block text-[14px] font-medium text-[#D1D5DB] mb-1.5">
              User / Issuer *
            </label>
            <select
              value={issuerId}
              onChange={(e) => setIssuerId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#0D1117]/85 text-[14px] text-[#F9FAFB] outline-none focus:border-[#10B981]"
            >
              {users.map((u) => (
                <option key={u.user_id} value={u.username}>
                  {u.username}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[14px] font-medium text-[#D1D5DB] mb-1.5">
              Date &amp; Time (DD/MM/YY HH:MM)
            </label>
            <input
              type="text"
              required
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[14px] font-mono text-[#F9FAFB] outline-none focus:border-[#10B981]"
            />
          </div>
          {mode === "OUT" && (
            <div>
              <label className="block text-[14px] font-medium text-[#D1D5DB] mb-1.5">Purpose</label>
              <select
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#0D1117]/85 text-[14px] text-[#F9FAFB] outline-none focus:border-[#10B981]"
              >
                {products.map((p) => (
                  <option key={p.product_id} value={p.product_id}>
                    {p.product_id} · {p.product_name}
                  </option>
                ))}
                <option value="rnd">rnd</option>
                <option value="other">other</option>
              </select>
            </div>
          )}
        </div>

        <div>
          <label className="block text-[14px] font-medium text-[#D1D5DB] mb-1.5">Remarks</label>
          <input
            type="text"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Optional note or invoice ref..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[14px] text-[#F9FAFB] outline-none focus:border-[#10B981]"
          />
        </div>

        <button
          type="submit"
          disabled={saving || !permitted}
          className="btn-snap w-full py-3 px-4 rounded-xl bg-[#10B981] text-[#0D1117] font-bold text-[15px] cursor-pointer disabled:opacity-40"
        >
          {saving ? "Recording..." : `Confirm ${mode} Transaction`}
        </button>
      </form>
    </GlassDrawer>
  );
}
