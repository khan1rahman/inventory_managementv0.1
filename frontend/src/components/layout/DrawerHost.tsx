"use client";

import React from "react";
import { useDrawer } from "@/core/state/drawer-context";
import { AuthDrawer } from "@/modules/auth/AuthDrawer";
import { UsersDrawer } from "@/modules/users/UsersDrawer";
import { AlertsDrawer } from "@/modules/materials/AlertsDrawer";
import { AddMaterialModal } from "@/modules/materials/AddMaterialModal";
import { QuickStockDrawer } from "@/modules/transactions/QuickStockDrawer";
import { ReceiptDrawer } from "@/modules/transactions/ReceiptDrawer";

export function DrawerHost() {
  const { drawer, closeDrawer } = useDrawer();

  return (
    <>
      <AuthDrawer open={drawer?.type === "auth"} onClose={closeDrawer} />
      <UsersDrawer
        open={drawer?.type === "users"}
        preselectUserId={drawer?.type === "users" ? drawer.preselectUserId : undefined}
        onClose={closeDrawer}
      />
      <AlertsDrawer open={drawer?.type === "alerts"} onClose={closeDrawer} />
      <AddMaterialModal
        open={drawer?.type === "add-material"}
        onCreated={drawer?.type === "add-material" ? drawer.onCreated : undefined}
        onClose={closeDrawer}
      />
      <QuickStockDrawer
        key={
          drawer?.type === "quick-stock"
            ? `${drawer.mode}-${drawer.itemId ?? "none"}`
            : "quick-stock-closed"
        }
        open={drawer?.type === "quick-stock"}
        initialMode={drawer?.type === "quick-stock" ? drawer.mode : "IN"}
        initialItemId={drawer?.type === "quick-stock" ? drawer.itemId : undefined}
        onClose={closeDrawer}
      />
      <ReceiptDrawer
        open={drawer?.type === "receipt"}
        transactionId={drawer?.type === "receipt" ? drawer.transactionId : null}
        onClose={closeDrawer}
      />
    </>
  );
}
