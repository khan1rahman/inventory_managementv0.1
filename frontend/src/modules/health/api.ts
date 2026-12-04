import { apiRequest } from "@/core/api/client";

export interface HealthResponse {
  status: string;
  database: string;
  integrity_check: string;
  counts: Record<string, number>;
}

export function fetchHealth() {
  return apiRequest<HealthResponse>("/backend-health", { useRootBase: true });
}
