"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Cpu,
  FileBarChart2,
  LayoutDashboard,
  LogIn,
  Package,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { SIDEBAR_NAV_ITEMS, type NavItemConfig } from "@/core/config/navigation";
import { useDrawer } from "@/core/state/drawer-context";
import { useAuth } from "@/modules/auth/auth-context";

function NavIcon({ iconKey }: { iconKey: NavItemConfig["iconKey"] }) {
  switch (iconKey) {
    case "dashboard":
      return <LayoutDashboard className="w-4 h-4 shrink-0" />;
    case "inventory":
      return <Package className="w-4 h-4 shrink-0" />;
    case "issue":
      return <ClipboardList className="w-4 h-4 shrink-0" />;
    case "products":
      return <Cpu className="w-4 h-4 shrink-0" />;
    case "reports":
      return <FileBarChart2 className="w-4 h-4 shrink-0" />;
  }
}

export function LeftSidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  dbHealthy,
  totalMaterials,
  totalAlerts,
  totalProducts,
  totalUsers,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  dbHealthy: boolean;
  totalMaterials: number | null;
  totalAlerts: number | null;
  totalProducts: number | null;
  totalUsers: number | null;
}) {
  const pathname = usePathname();
  const { openDrawer } = useDrawer();
  const { user, isAuthenticated, isAdmin } = useAuth();

  const opsItems = SIDEBAR_NAV_ITEMS.filter((i) => i.group === "operations");
  const engItems = SIDEBAR_NAV_ITEMS.filter((i) => i.group === "engineering");

  function badgeFor(href: string): string | null {
    if (href === "/inventory" && totalMaterials !== null) return String(totalMaterials);
    if (href === "/products" && totalProducts !== null) return String(totalProducts);
    return null;
  }

  const sidebarContent = (
    <div
      className={`glass-shell rounded-2xl h-full flex flex-col justify-between p-3.5 transition-all duration-200 ${
        collapsed ? "w-[78px]" : "w-[252px]"
      }`}
    >
      <div className="space-y-4">
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight text-[#F9FAFB] truncate">
                ElectroStock
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#9CA3AF]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    dbHealthy ? "bg-[#10B981]" : "bg-[#FB7185]"
                  }`}
                />
                <span>{dbHealthy ? "API & DB Connected" : "API Offline"}</span>
              </div>
            </div>
          )}
          {collapsed && (
            <div
              className="mx-auto w-8 h-8 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center text-xs font-bold text-[#34D399]"
              title="ElectroStock"
            >
              ES
            </div>
          )}
          {mobileOpen && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1 text-[#9CA3AF] hover:text-[#F9FAFB]"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Operations Navigation */}
        <div className="space-y-1">
          {!collapsed && (
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
              Operations
            </div>
          )}
          {opsItems.map((item) => {
            const active = pathname === item.href;
            const badge = badgeFor(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseMobile}
                title={collapsed ? item.label : undefined}
                className={`nav-snap flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border-l-[3px] text-xs font-medium ${
                  active
                    ? "bg-[#10B981]/18 border-l-[#10B981] text-[#F9FAFB] font-semibold"
                    : "border-l-transparent text-[#D1D5DB] hover:text-[#F9FAFB]"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={active ? "text-[#34D399]" : "text-[#9CA3AF]"}>
                    <NavIcon iconKey={item.iconKey} />
                  </span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && badge && (
                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-white/5 text-[#9CA3AF]">
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        {/* Engineering & Audit Navigation */}
        <div className="pt-2 border-t border-white/10 space-y-1">
          {!collapsed && (
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
              Engineering &amp; Audit
            </div>
          )}
          {engItems.map((item) => {
            const active = pathname === item.href;
            const badge = badgeFor(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseMobile}
                title={collapsed ? item.label : undefined}
                className={`nav-snap flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border-l-[3px] text-xs font-medium ${
                  active
                    ? "bg-[#10B981]/18 border-l-[#10B981] text-[#F9FAFB] font-semibold"
                    : "border-l-transparent text-[#D1D5DB] hover:text-[#F9FAFB]"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={active ? "text-[#34D399]" : "text-[#9CA3AF]"}>
                    <NavIcon iconKey={item.iconKey} />
                  </span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && badge && (
                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-white/5 text-[#9CA3AF]">
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        {/* Global Off-Window Drawer Shortcuts */}
        <div className="pt-2 border-t border-white/10 space-y-1">
          {!collapsed && (
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
              Quick Drawers
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              openDrawer({ type: "alerts" });
            }}
            title={collapsed ? "Stock Alerts Drawer" : undefined}
            className="nav-snap w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border-l-[3px] border-l-transparent text-xs text-[#D1D5DB] cursor-pointer"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Bell
                className={`w-4 h-4 shrink-0 ${
                  (totalAlerts ?? 0) > 0 ? "text-[#FB7185]" : "text-[#9CA3AF]"
                }`}
              />
              {!collapsed && <span className="truncate">Stock Alerts</span>}
            </span>
            {!collapsed && totalAlerts !== null && (
              <span
                className={`font-mono text-[11px] px-1.5 py-0.5 rounded ${
                  totalAlerts > 0
                    ? "bg-[#FB7185]/15 text-[#FB7185] font-semibold"
                    : "bg-white/5 text-[#9CA3AF]"
                }`}
              >
                {totalAlerts}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              openDrawer({ type: "users" });
            }}
            title={collapsed ? "Users / Issuers Drawer" : undefined}
            className="nav-snap w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border-l-[3px] border-l-transparent text-xs text-[#D1D5DB] cursor-pointer"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Users className="w-4 h-4 shrink-0 text-[#9CA3AF]" />
              {!collapsed && <span className="truncate">Users / Issuers</span>}
            </span>
            {!collapsed && totalUsers !== null && (
              <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-white/5 text-[#9CA3AF]">
                {totalUsers}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Pinned Master Auth Card & Collapse Toggle */}
      <div className="pt-3 border-t border-white/10 space-y-2">
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            openDrawer({ type: "auth" });
          }}
          className="btn-snap w-full rounded-xl border border-white/12 bg-white/[0.04] hover:border-[#10B981]/50 px-2.5 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            {isAuthenticated ? (
              <ShieldCheck className="w-4 h-4 text-[#34D399] shrink-0" />
            ) : (
              <LogIn className="w-4 h-4 text-[#9CA3AF] shrink-0" />
            )}
            {!collapsed && (
              <span className="truncate text-left">
                <span className="block text-[#F9FAFB] font-semibold truncate">
                  {isAuthenticated && user ? user.username : "Sign In"}
                </span>
                <span className="block text-[10px] text-[#9CA3AF]">
                  {isAuthenticated ? (isAdmin ? "Admin Master" : "Granted User") : "Master Login"}
                </span>
              </span>
            )}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:flex btn-snap w-full items-center justify-center gap-1.5 py-1.5 rounded-xl border border-white/10 text-[11px] text-[#9CA3AF] hover:text-[#F9FAFB] cursor-pointer"
        >
          {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          {!collapsed && <span>Collapse Island</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Floating Glass Island */}
      <aside className="hidden lg:block sticky top-3 h-[calc(100vh-24px)] shrink-0 ml-3 my-3 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Off-Window Left Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div onClick={onCloseMobile} className="fixed inset-0 bg-[#05080E]/70 backdrop-blur-sm" />
          <div className="relative z-10 p-3 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
