import { apiRequest } from "@/core/api/client";
import type {
  BatchInRequest,
  TransactionCreate,
  TransactionOut,
  TransactionReceiptOut,
  TransactionType,
} from "./types";

export function fetchTransactions(params?: {
  item_id?: number;
  transaction_type?: TransactionType;
  issuer_id?: string;
  sort_by?: "id" | "date" | "issuer_id";
  sort_order?: "asc" | "desc";
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.item_id) sp.set("item_id", String(params.item_id));
  if (params?.transaction_type) sp.set("transaction_type", params.transaction_type);
  if (params?.issuer_id) sp.set("issuer_id", params.issuer_id);
  if (params?.sort_by) sp.set("sort_by", params.sort_by);
  if (params?.sort_order) sp.set("sort_order", params.sort_order);
  sp.set("limit", String(params?.limit ?? 500));
  return apiRequest<TransactionOut[]>(`/transactions?${sp.toString()}`);
}

export function fetchTransactionReceipt(transactionId: number) {
  return apiRequest<TransactionReceiptOut>(`/transactions/${transactionId}/receipt`);
}

export function createTransaction(payload: TransactionCreate) {
  return apiRequest<TransactionOut>("/transactions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createBatchIn(payload: BatchInRequest) {
  return apiRequest<TransactionOut[]>("/transactions/batch-in", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
