"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Plus } from "lucide-react";
import { GlassDrawer } from "@/components/ui/GlassDrawer";
import { useDrawer } from "@/core/state/drawer-context";
import { useAuth } from "@/modules/auth/auth-context";
import * as materialsApi from "./api";
import type { MaterialAlertsOut } from "./types";

export function AlertsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { openDrawer } = useDrawer();
  const { hasPermission } = useAuth();
  const [data, setData] = useState<MaterialAlertsOut | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    materialsApi
      .fetchMaterialAlerts()
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  const canStockIn = hasPermission("stock:in");

  return (
    <GlassDrawer
      open={open}
      onClose={onClose}
      title="Stock Alerts Inspector"
      subtitle="Low & Zero Stock Monitor"
    >
      {loading || !data ? (
        <p className="text-xs text-[#9CA3AF]">Loading stock alerts...</p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="glass-card rounded-xl p-3">
              <div className="text-[#9CA3AF]">Zero Stock Items</div>
              <div className="text-xl font-bold font-mono text-[#FB7185] mt-0.5">
                {data.zero_stock_count}
              </div>
            </div>
            <div className="glass-card rounded-xl p-3">
              <div className="text-[#9CA3AF]">Total Alert Items</div>
              <div className="text-xl font-bold font-mono text-[#F9FAFB] mt-0.5">
                {data.low_stock_count}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {data.low_stock_items.length === 0 ? (
              <div className="glass-card rounded-xl p-4 text-xs text-[#34D399]">
                All {data.total_materials} materials are above minimum stock levels.
              </div>
            ) : (
              data.low_stock_items.map((item) => {
                const isZero = item.available_stock <= 0;
                return (
                  <div
                    key={item.item_id}
                    className="glass-card rounded-xl p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <AlertTriangle
                          className={`w-4 h-4 shrink-0 ${isZero ? "text-[#FB7185]" : "text-[#D1D5DB]"}`}
                        />
                        <span className="text-[14px] font-semibold text-[#F9FAFB] truncate">
                          #{item.item_id} · {item.item_name}
                        </span>
                      </div>
                      <p className="text-[13px] text-[#9CA3AF] mt-0.5 truncate">
                        {item.category}
                        {item.subcategory ? ` / ${item.subcategory}` : ""} · Stock:{" "}
                        <span className={isZero ? "text-[#FB7185] font-semibold" : "text-[#F9FAFB]"}>
                          {item.available_stock} {item.unit}
                        </span>{" "}
                        (min {item.minimum_stock})
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!canStockIn}
                      onClick={() => openDrawer({ type: "quick-stock", mode: "IN", itemId: item.item_id })}
                      className="btn-snap px-3 py-2 rounded-lg bg-[#10B981]/20 border border-[#10B981]/45 text-[#34D399] text-[13px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" /> IN
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </GlassDrawer>
  );
}
