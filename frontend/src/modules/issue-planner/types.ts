import type { TransactionOut } from "@/modules/transactions/types";

export interface PreparedIssueItemOut {
  bom_id: number;
  item_id: number;
  item_name: string;
  item_description: string | null;
  category: string;
  subcategory: string | null;
  unit: string;
  supplier: string | null;
  bom_quantity_per_unit: number | null;
  required_quantity: number | null;
  available_stock: number;
  shortage: number | null;
  can_issue: boolean;
  status: string;
}

export interface PrepareFromBomResponse {
  product_id: string;
  product_name: string;
  bom_name: string | null;
  product_quantity: number;
  all_ready: boolean;
  items: PreparedIssueItemOut[];
}

export interface BatchIssueRequest {
  items: {
    item_id: number;
    quantity: number;
    purpose?: string | null;
    remarks?: string | null;
  }[];
  transaction_date: string;
  issuer_id: string;
  remarks?: string | null;
}

export interface BatchIssueResponse {
  batch_reference: string;
  issuer_id: string;
  transaction_date: string;
  total_lines: number;
  transactions: TransactionOut[];
}
