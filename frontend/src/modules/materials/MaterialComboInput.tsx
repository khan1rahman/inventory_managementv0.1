"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Plus } from "lucide-react";
import type { MaterialOut } from "@/modules/materials/types";

interface MaterialComboInputProps {
  materials: MaterialOut[];
  valueItemId: number | null;
  onSelect: (material: MaterialOut) => void;
  onRequestAddMaterial?: () => void;
  placeholder?: string;
  size?: "compact" | "drawer";
}

export function MaterialComboInput({
  materials,
  valueItemId,
  onSelect,
  onRequestAddMaterial,
  placeholder = "Type item ID/name or click dropdown...",
  size = "compact",
}: MaterialComboInputProps) {
  const isDrawer = size === "drawer";
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selected = useMemo(
    () => materials.find((m) => m.item_id === valueItemId) || null,
    [materials, valueItemId]
  );

  const [draftQuery, setDraftQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 280,
  });

  const displayText = editing
    ? draftQuery
    : selected
      ? `#${selected.item_id} · ${selected.item_name}`
      : draftQuery;

  const updateCoords = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setCoords({
      top: rect.bottom + 4,
      left: rect.left,
      width: Math.max(rect.width, 280),
    });
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
        setEditing(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onReposition = () => updateCoords();
    window.addEventListener("scroll", onReposition, true);
    window.addEventListener("resize", onReposition);
    return () => {
      window.removeEventListener("scroll", onReposition, true);
      window.removeEventListener("resize", onReposition);
    };
  }, [open, updateCoords]);

  const matches = useMemo(() => {
    const clean = (editing ? draftQuery : "").trim().toLowerCase();
    if (!clean) return materials.slice(0, 80);
    return materials
      .filter(
        (m) =>
          String(m.item_id).includes(clean) ||
          m.item_name.toLowerCase().includes(clean) ||
          (m.item_description || "").toLowerCase().includes(clean) ||
          m.category.toLowerCase().includes(clean)
      )
      .slice(0, 80);
  }, [materials, draftQuery, editing]);

  const dropdownMenu =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={menuRef}
            style={{ top: coords.top, left: coords.left, width: coords.width }}
            className="fixed glass-modal rounded-xl p-1 z-[90] max-h-60 overflow-y-auto"
          >
            {matches.length === 0 ? (
              <div className="p-2.5 text-xs space-y-2">
                <div className="text-[#FB7185]">No matching material in Inventory Master.</div>
                {onRequestAddMaterial && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      setEditing(false);
                      onRequestAddMaterial();
                    }}
                    className="btn-snap w-full py-1.5 px-2.5 rounded-lg bg-[#10B981]/20 border border-[#10B981]/45 text-[#34D399] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Material to Materials List First
                  </button>
                )}
              </div>
            ) : (
              matches.map((m) => (
                <button
                  key={m.item_id}
                  type="button"
                  onClick={() => {
                    onSelect(m);
                    setDraftQuery(`#${m.item_id} · ${m.item_name}`);
                    setEditing(false);
                    setOpen(false);
                  }}
                  className={`glass-row-hover w-full text-left px-3 py-2 rounded-lg flex items-center justify-between gap-2 cursor-pointer ${
                    isDrawer ? "text-[14px]" : "text-xs"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[#F9FAFB] font-medium truncate">
                      #{m.item_id} · {m.item_name}
                    </div>
                    <div
                      className={`text-[#9CA3AF] truncate ${
                        isDrawer ? "text-[12px]" : "text-[10px]"
                      }`}
                    >
                      {m.item_description || m.category}
                      {m.subcategory ? ` / ${m.subcategory}` : ""}
                    </div>
                  </div>
                  <span
                    className={`font-mono shrink-0 ${
                      isDrawer ? "text-[13px]" : "text-[11px]"
                    } ${m.available_stock <= 0 ? "text-[#FB7185]" : "text-[#34D399]"}`}
                  >
                    {m.available_stock} {m.unit}
                  </span>
                </button>
              ))
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className="relative min-w-[230px]">
      <div className="flex items-center rounded-xl border border-white/15 bg-[#0D1117]/85 focus-within:border-[#10B981] overflow-hidden">
        <input
          type="text"
          value={displayText}
          onFocus={() => {
            setDraftQuery(selected ? `#${selected.item_id} · ${selected.item_name}` : "");
            setEditing(true);
            updateCoords();
            setOpen(true);
          }}
          onChange={(e) => {
            setDraftQuery(e.target.value);
            setEditing(true);
            updateCoords();
            setOpen(true);
          }}
          placeholder={placeholder}
          className={`flex-1 bg-transparent outline-none min-w-0 text-[#F9FAFB] placeholder-[#6B7280] ${
            isDrawer ? "px-3.5 py-2.5 text-[14px]" : "px-2.5 py-1.5 text-xs"
          }`}
        />
        <button
          type="button"
          onClick={() => {
            updateCoords();
            setOpen((o) => !o);
          }}
          className={`text-[#9CA3AF] hover:text-[#F9FAFB] border-l border-white/10 cursor-pointer ${
            isDrawer ? "px-3 py-2.5" : "px-2 py-1.5"
          }`}
          aria-label="Browse materials dropdown"
        >
          <ChevronDown className={isDrawer ? "w-4 h-4" : "w-3.5 h-3.5"} />
        </button>
      </div>
      {dropdownMenu}
    </div>
  );
}
