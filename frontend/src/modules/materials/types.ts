export interface MaterialOut {
  item_id: number;
  item_name: string;
  item_description: string | null;
  category: string;
  subcategory: string | null;
  unit: string;
  minimum_stock: number;
  available_stock: number;
  supplier: string | null;
}

export interface MaterialCreate {
  item_name: string;
  item_description?: string | null;
  category: string;
  subcategory?: string | null;
  unit: string;
  minimum_stock: number;
  supplier?: string | null;
}

export interface MaterialUpdate {
  item_name?: string;
  item_description?: string | null;
  category?: string;
  subcategory?: string | null;
  unit?: string;
  minimum_stock?: number;
  supplier?: string | null;
}

export interface CategorySummary {
  category: string;
  subcategories: string[];
  item_count: number;
}

export interface MaterialAlertsOut {
  total_materials: number;
  low_stock_count: number;
  zero_stock_count: number;
  low_stock_items: MaterialOut[];
}
