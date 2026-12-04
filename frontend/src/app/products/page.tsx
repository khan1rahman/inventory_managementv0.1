import React, { Suspense } from "react";
import { ProductsBomsPage } from "@/modules/products/ProductsBomsPage";

export default function ProductsRoutePage() {
  return (
    <Suspense fallback={<div className="p-4 text-xs text-[#9CA3AF]">Loading Products &amp; BOMs...</div>}>
      <ProductsBomsPage />
    </Suspense>
  );
}
