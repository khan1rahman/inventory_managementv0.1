import type { UserOut } from "@/modules/users/types";

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  auth_enforced: boolean;
  user: UserOut;
}

export interface AuthStatusOut {
  auth_enforced: boolean;
  user: UserOut | null;
}
