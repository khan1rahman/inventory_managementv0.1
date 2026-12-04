"use client";

import React, { useState } from "react";
import { GlassModal } from "@/components/ui/GlassModal";
import { useToast } from "@/core/state/toast-context";
import { useDrawer } from "@/core/state/drawer-context";
import * as materialsApi from "./api";

export function AddMaterialModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: (itemId: number) => void;
}) {
  const { pushToast } = useToast();
  const { triggerRefresh } = useDrawer();

  const [itemName, setItemName] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [category, setCategory] = useState("");
  const [subcategory, setSubcategory] = useState("");
  const [unit, setUnit] = useState("pcs");
  const [minimumStock, setMinimumStock] = useState("0");
  const [supplier, setSupplier] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await materialsApi.createMaterial({
        item_name: itemName,
        item_description: itemDescription || null,
        category,
        subcategory: subcategory || null,
        unit,
        minimum_stock: Number(minimumStock) || 0,
        supplier: supplier || null,
      });
      pushToast("mint", `Added material #${created.item_id}: ${created.item_name}`);
      setItemName("");
      setItemDescription("");
      setCategory("");
      setSubcategory("");
      setUnit("pcs");
      setMinimumStock("0");
      setSupplier("");
      triggerRefresh();
      onCreated?.(created.item_id);
      onClose();
    } catch (err) {
      pushToast("red", "Failed to add material", err instanceof Error ? err.message : "Error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <GlassModal
      open={open}
      onClose={onClose}
      title="Add New Material"
      subtitle="Inventory Master"
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Item Name *</label>
            <input
              type="text"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g. esp32-s3-wroom"
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB] outline-none focus:border-[#10B981]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Unit *</label>
            <input
              type="text"
              required
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="pcs / m / reel"
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB] outline-none focus:border-[#10B981]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#9CA3AF] mb-1">Item Description</label>
          <input
            type="text"
            value={itemDescription}
            onChange={(e) => setItemDescription(e.target.value)}
            placeholder="Dual-core WiFi/BLE MCU module"
            className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB] outline-none focus:border-[#10B981]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Category *</label>
            <input
              type="text"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. microcontrollers"
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB] outline-none focus:border-[#10B981]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Subcategory</label>
            <input
              type="text"
              value={subcategory}
              onChange={(e) => setSubcategory(e.target.value)}
              placeholder="e.g. wifi_modules"
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB] outline-none focus:border-[#10B981]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Minimum Stock Alert</label>
            <input
              type="number"
              min="0"
              step="any"
              value={minimumStock}
              onChange={(e) => setMinimumStock(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB] outline-none focus:border-[#10B981]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Supplier</label>
            <input
              type="text"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="e.g. mouser / digikey"
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB] outline-none focus:border-[#10B981]"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="btn-snap px-4 py-2 rounded-xl border border-white/15 text-xs text-[#D1D5DB] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-snap px-4 py-2 rounded-xl bg-[#10B981] text-[#0D1117] text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {saving ? "Saving..." : "Submit New Material"}
          </button>
        </div>
      </form>
    </GlassModal>
  );
}
