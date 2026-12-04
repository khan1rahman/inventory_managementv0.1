export interface MaterialMonthlyRow {
  item_id: number;
  item_name: string;
  item_description: string | null;
  category: string;
  subcategory: string | null;
  unit: string;
  in_count: number;
  out_count: number;
  total_transactions: number;
  total_in: number;
  total_out: number;
  net_change: number;
  current_stock: number;
  minimum_stock: number;
  low_stock: boolean;
  out_of_stock: boolean;
}

export interface UserMonthlySummary {
  issuer_id: string;
  in_count: number;
  out_count: number;
  total_in_qty: number;
  total_out_qty: number;
}

export interface MonthlyReportPayload {
  report_month: string;
  total_in_transactions: number;
  total_out_transactions: number;
  total_in_quantity: number;
  total_out_quantity: number;
  low_stock_items_count: number;
  out_of_stock_items_count: number;
  materials: MaterialMonthlyRow[];
  by_user: UserMonthlySummary[];
}

export interface MonthlyReportSummaryOut {
  report_id: number;
  report_month: string;
  generated_on: string;
  generated_by: string;
  remarks: string | null;
}

export interface MonthlyReportDetailOut {
  report_id: number | null;
  report_month: string;
  generated_on: string;
  generated_by: string;
  remarks: string | null;
  report_data: MonthlyReportPayload;
}
