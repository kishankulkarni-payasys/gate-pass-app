import { Role } from './auth';

export interface AdminUser {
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

export interface UserCreateRequest {
  username: string;
  password: string;
  full_name: string;
  role: Role;
  email?: string | null;
  contact_no?: string | null;
  project_ids: number[];
  machine_ids: number[];
}

export interface UserUpdateRequest {
  full_name?: string;
  role?: Role;
  is_active?: boolean;
  password?: string;
  email?: string | null;
  contact_no?: string | null;
  project_ids?: number[];
  machine_ids?: number[];
}

// Roles whose data access is scoped to their assigned project(s)/machine(s).
// admin and site_supervisor are exempt and always see every project — see Backend/app/models.py::PROJECT_SCOPED_ROLES.
export const PROJECT_SCOPED_ROLES: Role[] = ['security_guard', 'weighbridge_operator', 'store_incharge', 'quality_inspector'];
