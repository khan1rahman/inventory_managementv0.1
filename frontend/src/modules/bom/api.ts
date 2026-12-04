import { apiRequest } from "@/core/api/client";
import type { BomBatchCreate, BomGroupSummary, BomOut } from "./types";

export function fetchAllBomGroups(productId?: string) {
  const sp = new URLSearchParams();
  if (productId) sp.set("product_id", productId);
  const qs = sp.toString();
  return apiRequest<BomGroupSummary[]>(`/bom/groups${qs ? `?${qs}` : ""}`);
}

export function fetchProductBoms(productId: string) {
  return apiRequest<BomGroupSummary[]>(`/products/${encodeURIComponent(productId)}/boms`);
}

export function fetchProductBomRows(productId: string, bomName?: string) {
  const sp = new URLSearchParams();
  if (bomName) sp.set("bom_name", bomName);
  const qs = sp.toString();
  return apiRequest<BomOut[]>(
    `/products/${encodeURIComponent(productId)}/bom${qs ? `?${qs}` : ""}`
  );
}

export function createBomBatch(payload: BomBatchCreate) {
  return apiRequest<BomOut[]>("/bom/batch", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateBomRow(bomId: number, payload: { item_id?: number; item_quantity?: number }) {
  return apiRequest<BomOut>(`/bom/${bomId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteBomRow(bomId: number) {
  return apiRequest<void>(`/bom/${bomId}`, { method: "DELETE" });
}
