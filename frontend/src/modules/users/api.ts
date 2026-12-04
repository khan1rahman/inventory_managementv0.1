import { apiRequest } from "@/core/api/client";
import type { PermissionCatalogItem, UserCreate, UserOut, UserUpdate } from "./types";

export function fetchUsers(params?: { search?: string; active_only?: boolean }) {
  const sp = new URLSearchParams();
  if (params?.search) sp.set("search", params.search);
  if (params?.active_only) sp.set("active_only", "true");
  sp.set("limit", "1000");
  const qs = sp.toString();
  return apiRequest<UserOut[]>(`/users${qs ? `?${qs}` : ""}`);
}

export function fetchPermissionsCatalog() {
  return apiRequest<PermissionCatalogItem[]>("/users/permissions-catalog");
}

export function createUser(payload: UserCreate) {
  return apiRequest<UserOut>("/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateUser(userId: number, payload: UserUpdate) {
  return apiRequest<UserOut>(`/users/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteUser(userId: number) {
  return apiRequest<void>(`/users/${userId}`, { method: "DELETE" });
}
