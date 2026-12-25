import axios from 'axios';
import { API_BASE_URL } from '../config/env';
import { getToken } from '../auth/tokenStorage';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

apiClient.interceptors.request.use(async config => {
  const token = await getToken();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (error.response?.status === 401) return 'Your session has expired. Please log in again.';
    if (!error.response) return 'Cannot reach the server. Check that the backend is running and try again.';
  }
  return fallback;
}

export default apiClient;
