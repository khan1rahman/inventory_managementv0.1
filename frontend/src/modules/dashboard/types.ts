import type { MaterialOut } from "@/modules/materials/types";
import type { ProductOut } from "@/modules/products/types";
import type { MonthlyReportSummaryOut } from "@/modules/reports/types";
import type { UserOut } from "@/modules/users/types";

export interface StockMovementChip {
  transaction_id: number;
  item_id: number;
  item_name: string;
  item_description: string | null;
  unit: string;
  supplier: string | null;
  transaction_type: string;
  transaction_date: string;
  issuer_id: string;
  quantity: number;
  purpose: string | null;
  remarks: string | null;
}

export interface ProductSummaryChip {
  product_id: string;
  product_name: string;
  product_description: string | null;
  bom_items_count: number;
}

export interface DashboardSummaryOut {
  total_materials: number;
  low_stock_count: number;
  zero_stock_count: number;
  in_stock_count: number;
  total_products: number;
  total_bom_rows: number;
  total_users: number;
  alerts: MaterialOut[];
  last_in: StockMovementChip | NoneCompat;
  last_out: StockMovementChip | NoneCompat;
  products: ProductSummaryChip[];
  latest_report: MonthlyReportSummaryOut | null;
}

type NoneCompat = null;

export interface GlobalSearchOut {
  query: string;
  materials: MaterialOut[];
  products: ProductOut[];
  users: UserOut[];
}
