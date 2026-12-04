import { apiRequest } from "@/core/api/client";
import type {
  CategorySummary,
  MaterialAlertsOut,
  MaterialCreate,
  MaterialOut,
  MaterialUpdate,
} from "./types";

export function fetchMaterials(params?: {
  category?: string;
  subcategory?: string;
  search?: string;
  low_stock_only?: boolean;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.category) sp.set("category", params.category);
  if (params?.subcategory) sp.set("subcategory", params.subcategory);
  if (params?.search) sp.set("search", params.search);
  if (params?.low_stock_only) sp.set("low_stock_only", "true");
  sp.set("limit", String(params?.limit ?? 1000));
  return apiRequest<MaterialOut[]>(`/materials?${sp.toString()}`);
}

export function fetchCategories() {
  return apiRequest<CategorySummary[]>("/materials/categories");
}

export function fetchMaterialAlerts() {
  return apiRequest<MaterialAlertsOut>("/materials/alerts?limit=200");
}

export function createMaterial(payload: MaterialCreate) {
  return apiRequest<MaterialOut>("/materials", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateMaterial(itemId: number, payload: MaterialUpdate) {
  return apiRequest<MaterialOut>(`/materials/${itemId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
