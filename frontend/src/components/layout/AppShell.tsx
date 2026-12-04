"use client";

import React, { useEffect, useState } from "react";
import { LeftSidebar } from "./LeftSidebar";
import { TopCommandBar } from "./TopCommandBar";
import { DrawerHost } from "./DrawerHost";
import { ToastHost } from "@/components/ui/ToastHost";
import { useDrawer } from "@/core/state/drawer-context";
import * as healthApi from "@/modules/health/api";
import * as dashboardApi from "@/modules/dashboard/api";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { refreshTick } = useDrawer();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [dbHealthy, setDbHealthy] = useState(false);
  const [counts, setCounts] = useState<{
    materials: number | null;
    alerts: number | null;
    products: number | null;
    users: number | null;
  }>({
    materials: null,
    alerts: null,
    products: null,
    users: null,
  });

  useEffect(() => {
    let active = true;
    Promise.allSettled([healthApi.fetchHealth(), dashboardApi.fetchDashboardSummary()]).then(
      ([healthRes, dashRes]) => {
        if (!active) return;
        setDbHealthy(
          healthRes.status === "fulfilled" && healthRes.value.status === "ok"
        );
        if (dashRes.status === "fulfilled") {
          setCounts({
            materials: dashRes.value.total_materials,
            alerts: dashRes.value.low_stock_count,
            products: dashRes.value.total_products,
            users: dashRes.value.total_users,
          });
        }
      }
    );
    return () => {
      active = false;
    };
  }, [refreshTick]);

  return (
    <div className="graphite-canvas min-h-screen flex">
      <LeftSidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        dbHealthy={dbHealthy}
        totalMaterials={counts.materials}
        totalAlerts={counts.alerts}
        totalProducts={counts.products}
        totalUsers={counts.users}
      />

      <div className="flex-1 min-w-0 flex flex-col p-3 lg:p-4 lg:pl-4 gap-4 max-w-[1600px] mx-auto w-full">
        <TopCommandBar
          onOpenMobileNav={() => setMobileOpen(true)}
          alertsCount={counts.alerts}
        />
        <main className="flex-1 min-w-0 pb-6">{children}</main>
      </div>

      <DrawerHost />
      <ToastHost />
    </div>
  );
}
