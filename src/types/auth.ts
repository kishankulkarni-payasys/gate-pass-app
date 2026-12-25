export type Role =
  | 'admin'
  | 'security_guard'
  | 'weighbridge_operator'
  | 'store_incharge'
  | 'quality_inspector'
  | 'site_supervisor';

export interface LoginResponse {
  id: number;
  username: string;
  full_name: string;
  role: Role;
  is_active: boolean;
  created_at: string;
  access_token: string;
}

export interface CurrentUser {
  id: number;
  username: string;
  full_name: string;
  role: Role;
  is_active: boolean;
  created_at: string;
  email?: string | null;
  contact_no?: string | null;
  project_ids: number[];
  machine_ids: number[];
}
