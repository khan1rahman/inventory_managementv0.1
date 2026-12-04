"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

interface GlassDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function GlassDrawer({
  open,
  onClose,
  title,
  subtitle,
  widthClass = "max-w-[540px]",
  children,
  footer,
}: GlassDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#05080E]/65 backdrop-blur-sm transition-opacity"
      />
      <aside
        role="dialog"
        aria-modal="true"
        className={`relative z-10 h-full w-full ${widthClass} glass-drawer flex flex-col text-[14px]`}
      >
        <div className="flex items-start justify-between gap-3 px-6 py-5 border-b border-white/10">
          <div className="min-w-0">
            {subtitle && (
              <p className="text-[13px] font-semibold uppercase tracking-wider text-[#34D399]">
                {subtitle}
              </p>
            )}
            <h2 className="text-[21px] font-bold text-[#F9FAFB] truncate">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-snap p-1.5 rounded-xl border border-white/15 bg-white/5 text-[#D1D5DB] hover:border-[#10B981]/60 hover:text-[#F9FAFB] cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">{children}</div>

        {footer && (
          <div className="px-6 py-4 border-t border-white/10 bg-[#0D1117]/60">{footer}</div>
        )}
      </aside>
    </div>
  );
}
