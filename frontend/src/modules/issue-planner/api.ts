import { apiRequest } from "@/core/api/client";
import type { BatchIssueRequest, BatchIssueResponse, PrepareFromBomResponse } from "./types";

export function prepareFromBom(payload: {
  product_id: string;
  product_quantity: number;
  bom_name?: string | null;
}) {
  return apiRequest<PrepareFromBomResponse>("/issue-planner/prepare-from-bom", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function commitBatchIssue(payload: BatchIssueRequest) {
  return apiRequest<BatchIssueResponse>("/issue-planner/commit", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
