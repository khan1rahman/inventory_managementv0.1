export type TransactionType = "IN" | "OUT";

export interface TransactionCreate {
  item_id: number;
  transaction_type: TransactionType;
  transaction_date: string;
  issuer_id: string;
  quantity: number;
  purpose?: string | null;
  remarks?: string | null;
}

export interface BatchInRequest {
  items: { item_id: number; quantity: number; remarks?: string | null }[];
  transaction_date: string;
  issuer_id: string;
  remarks?: string | null;
}

export interface TransactionOut {
  transaction_id: number;
  item_id: number;
  item_name: string;
  item_description: string | null;
  category: string;
  subcategory: string | null;
  unit: string;
  supplier: string | null;
  available_stock: number;
  transaction_type: TransactionType;
  transaction_date: string;
  issuer_id: string;
  quantity: number;
  purpose: string | null;
  remarks: string | null;
}

export interface TransactionReceiptOut {
  receipt_number: string;
  transaction_id: number;
  transaction_type: TransactionType;
  transaction_date: string;
  issuer_id: string;
  issuer_name: string | null;
  item_id: number;
  item_name: string;
  item_description: string | null;
  category: string;
  subcategory: string | null;
  unit: string;
  quantity: number;
  balance_after: number;
  purpose: string | null;
  remarks: string | null;
}
