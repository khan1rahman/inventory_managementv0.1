import { apiRequest } from "@/core/api/client";
import type { AuthStatusOut, LoginRequest, LoginResponse } from "./types";

export function login(payload: LoginRequest) {
  return apiRequest<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function logout() {
  return apiRequest<{ status: string }>("/auth/logout", { method: "POST" });
}

export function fetchAuthMe() {
  return apiRequest<AuthStatusOut>("/auth/me");
}
