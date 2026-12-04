export type UserRole = "admin" | "user";

export interface UserOut {
  user_id: number;
  username: string;
  full_name: string | null;
  role: UserRole;
  permissions: string[];
  is_active: boolean;
  created_on: string;
}

export interface UserCreate {
  username: string;
  full_name?: string | null;
  password: string;
  role: UserRole;
  permissions: string[];
  is_active: boolean;
}

export interface UserUpdate {
  full_name?: string | null;
  password?: string;
  role?: UserRole;
  permissions?: string[];
  is_active?: boolean;
}

export interface PermissionCatalogItem {
  key: string;
  module: string;
  label: string;
}
