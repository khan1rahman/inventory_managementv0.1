import React, { Suspense } from "react";
import { InventoryPage } from "@/modules/materials/InventoryPage";

export default function InventoryRoutePage() {
  return (
    <Suspense fallback={<div className="p-4 text-xs text-[#9CA3AF]">Loading Inventory...</div>}>
      <InventoryPage />
    </Suspense>
  );
}
