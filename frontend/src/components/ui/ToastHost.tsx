"use client";

import React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useToast } from "@/core/state/toast-context";

export function ToastHost() {
  const { toasts, dismissToast } = useToast();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[80] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const isRed = toast.tone === "red";
        const isMint = toast.tone === "mint";
        const Icon = isRed ? AlertCircle : isMint ? CheckCircle2 : Info;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto glass-modal rounded-xl px-4 py-3 flex items-start gap-3 border-l-4 ${
              isRed
                ? "border-l-[#FB7185] border-[#FB7185]/35"
                : isMint
                  ? "border-l-[#10B981] border-[#10B981]/35"
                  : "border-l-white/40"
            }`}
          >
            <Icon
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                isRed ? "text-[#FB7185]" : isMint ? "text-[#34D399]" : "text-[#D1D5DB]"
              }`}
            />
            <div className="flex-1 min-w-0 text-xs">
              <p className={`font-semibold ${isRed ? "text-[#FB7185]" : "text-[#F9FAFB]"}`}>
                {toast.title}
              </p>
              {toast.detail && (
                <p className="text-[#D1D5DB] mt-0.5 break-words">{toast.detail}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-[#9CA3AF] hover:text-[#F9FAFB] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
