"use client";

import React, { createContext, useCallback, useContext, useState } from "react";

export type ActiveDrawer =
  | { type: "auth" }
  | { type: "users"; preselectUserId?: number }
  | { type: "alerts" }
  | { type: "add-material"; onCreated?: (itemId: number) => void }
  | { type: "quick-stock"; mode: "IN" | "OUT"; itemId?: number }
  | { type: "receipt"; transactionId: number }
  | null;

interface DrawerContextValue {
  drawer: ActiveDrawer;
  openDrawer: (next: Exclude<ActiveDrawer, null>) => void;
  closeDrawer: () => void;
  refreshTick: number;
  triggerRefresh: () => void;
}

const DrawerContext = createContext<DrawerContextValue | null>(null);

export function DrawerProvider({ children }: { children: React.ReactNode }) {
  const [drawer, setDrawer] = useState<ActiveDrawer>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const openDrawer = useCallback((next: Exclude<ActiveDrawer, null>) => {
    setDrawer(next);
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawer(null);
  }, []);

  const triggerRefresh = useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  return (
    <DrawerContext.Provider value={{ drawer, openDrawer, closeDrawer, refreshTick, triggerRefresh }}>
      {children}
    </DrawerContext.Provider>
  );
}

export function useDrawer() {
  const ctx = useContext(DrawerContext);
  if (!ctx) throw new Error("useDrawer must be used within DrawerProvider");
  return ctx;
}
