export interface ProductOut {
  product_id: string;
  product_name: string;
  product_description: string | null;
}

export interface ProductCreate {
  product_name: string;
  product_description?: string | null;
}

export interface ProductUpdate {
  product_name?: string;
  product_description?: string | null;
}
