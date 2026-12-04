export interface BomOut {
  bom_id: number;
  product_id: string;
  bom_name: string;
  product_name: string | null;
  product_description: string | null;
  item_id: number;
  item_name: string | null;
  item_description: string | null;
  category: string | null;
  subcategory: string | null;
  unit: string | null;
  available_stock: number;
  supplier: string | null;
  item_quantity: number | null;
  created_by: string;
  created_on: string;
  last_updated_on: string;
}

export interface BomGroupSummary {
  product_id: string;
  product_name: string | null;
  product_description: string | null;
  bom_name: string;
  created_by: string;
  item_count: number;
  created_on: string;
  last_updated_on: string;
}

export interface BomBatchCreate {
  product_id: string;
  bom_name: string;
  created_by?: string | null;
  items: { item_id: number; item_quantity: number }[];
}
