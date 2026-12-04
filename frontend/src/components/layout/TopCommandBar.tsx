"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Bell, LogIn, Menu, Plus, ShieldCheck } from "lucide-react";
import { SIDEBAR_NAV_ITEMS } from "@/core/config/navigation";
import { useDrawer } from "@/core/state/drawer-context";
import { useAuth } from "@/modules/auth/auth-context";
import { ScopedSearchBar } from "@/modules/dashboard/ScopedSearchBar";

export function TopCommandBar({
  onOpenMobileNav,
  alertsCount,
}: {
  onOpenMobileNav: () => void;
  alertsCount: number | null;
}) {
  const pathname = usePathname();
  const { openDrawer } = useDrawer();
  const { user, isAuthenticated, isAdmin, hasPermission } = useAuth();

  const currentNav = SIDEBAR_NAV_ITEMS.find((item) => item.href === pathname);
  const canQuickStock = hasPermission("stock:in") || hasPermission("stock:out");

  return (
    <header className="sticky top-3 z-20 glass-shell rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="lg:hidden p-2 rounded-xl border border-white/15 bg-white/5 text-[#F9FAFB] cursor-pointer"
          aria-label="Open navigation"
        >
          <Menu className="w-4 h-4" />
        </button>
        <div className="hidden sm:block">
          <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">ElectroStock OS</div>
          <div className="text-sm font-bold text-[#F9FAFB]">{currentNav?.label || "Workspace"}</div>
        </div>
      </div>

      <ScopedSearchBar />

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!canQuickStock}
          onClick={() => openDrawer({ type: "quick-stock", mode: hasPermission("stock:in") ? "IN" : "OUT" })}
          title={canQuickStock ? "Quick Stock IN/OUT" : "Sign in with stock permission"}
          className="btn-snap px-3 py-2 rounded-xl bg-[#10B981] text-[#0D1117] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Quick Stock</span>
        </button>

        <button
          type="button"
          onClick={() => openDrawer({ type: "alerts" })}
          className="btn-snap relative p-2 rounded-xl border border-white/15 bg-white/5 text-[#D1D5DB] hover:border-[#10B981]/50 cursor-pointer"
          aria-label="Open alerts drawer"
        >
          <Bell className={`w-4 h-4 ${(alertsCount ?? 0) > 0 ? "text-[#FB7185]" : ""}`} />
          {(alertsCount ?? 0) > 0 && (
            <span className="absolute -top-1 -right-1 px-1.5 min-w-[18px] h-[18px] rounded-full bg-[#FB7185] text-[#0D1117] text-[10px] font-bold flex items-center justify-center">
              {alertsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => openDrawer({ type: "auth" })}
          className="btn-snap px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:border-[#10B981]/50 text-xs font-medium text-[#F9FAFB] flex items-center gap-1.5 cursor-pointer"
        >
          {isAuthenticated ? (
            <ShieldCheck className="w-3.5 h-3.5 text-[#34D399]" />
          ) : (
            <LogIn className="w-3.5 h-3.5 text-[#9CA3AF]" />
          )}
          <span className="hidden sm:inline">
            {isAuthenticated && user ? `${user.username}${isAdmin ? " · Admin" : ""}` : "Master Login"}
          </span>
        </button>
      </div>
    </header>
  );
}
