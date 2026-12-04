import { apiRequest } from "@/core/api/client";
import type { ProductCreate, ProductOut, ProductUpdate } from "./types";

export function fetchProducts(search?: string) {
  const sp = new URLSearchParams();
  if (search) sp.set("search", search);
  sp.set("limit", "1000");
  return apiRequest<ProductOut[]>(`/products?${sp.toString()}`);
}

export function createProduct(payload: ProductCreate) {
  return apiRequest<ProductOut>("/products", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateProduct(productId: string, payload: ProductUpdate) {
  return apiRequest<ProductOut>(`/products/${encodeURIComponent(productId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteProduct(productId: string) {
  return apiRequest<void>(`/products/${encodeURIComponent(productId)}`, {
    method: "DELETE",
  });
}
