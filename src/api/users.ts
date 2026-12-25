import apiClient from './client';
import { AdminUser, UserCreateRequest, UserUpdateRequest } from '../types/admin';

// All admin-only. See Backend/app/routers/users.py.
export async function listUsers(): Promise<AdminUser[]> {
  const { data } = await apiClient.get<AdminUser[]>('/users');
  return data;
}

export async function createUser(payload: UserCreateRequest): Promise<AdminUser> {
  const { data } = await apiClient.post<AdminUser>('/users', payload);
  return data;
}

export async function updateUser(userId: number, payload: UserUpdateRequest): Promise<AdminUser> {
  const { data } = await apiClient.patch<AdminUser>(`/users/${userId}`, payload);
  return data;
}
