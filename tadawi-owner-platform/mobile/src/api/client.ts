import { API_URL } from '../config';
import type { ApiResponse } from '../types';
import { getAccessToken, getRefreshToken, saveTokens, clearTokens } from '../storage/secure';

async function request<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const token = await getAccessToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch(`${API_URL}${path}`, { ...options, headers });
    const json = (await res.json()) as ApiResponse<T>;
    if (res.status === 401 && json.code === 'SESSION_EXPIRED') {
      const refreshed = await refreshSession();
      if (refreshed) return request<T>(path, options);
    }
    return json;
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'غير متصل', retryable: true };
  }
}

async function refreshSession(): Promise<boolean> {
  const refresh = await getRefreshToken();
  if (!refresh) return false;
  const res = await fetch(`${API_URL}/api/v1/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: refresh }),
  });
  const json = await res.json();
  if (!json.ok || !json.data?.accessToken) return false;
  await saveTokens(json.data.accessToken, json.data.refreshToken);
  return true;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ accessToken: string; refreshToken: string; organizationId: string }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request('/api/v1/auth/logout', { method: 'POST' }),
  me: () => request('/api/v1/me'),
  organization: () => request('/api/v1/organization'),
  branches: () => request('/api/v1/branches'),
  dashboard: (branchId?: string) =>
    request(`/api/v1/dashboard${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ''}`),
  revenue: (branchId?: string) =>
    request(`/api/v1/reports/revenue${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ''}`),
  customers: () => request('/api/v1/reports/customers'),
  sessions: () => request('/api/v1/reports/sessions'),
  appointments: () => request('/api/v1/reports/appointments'),
  employees: (branchId?: string) =>
    request(`/api/v1/reports/employees${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ''}`),
  inventory: (branchId?: string) =>
    request(`/api/v1/reports/inventory${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ''}`),
  devices: () => request('/api/v1/devices'),
  license: () => request('/api/v1/license'),
  alerts: () => request('/api/v1/alerts'),
  notificationPrefs: () => request('/api/v1/notifications/prefs'),
  updateNotificationPrefs: (prefs: Record<string, unknown>) =>
    request('/api/v1/notifications/prefs', { method: 'PUT', body: JSON.stringify(prefs) }),
  clearSession: clearTokens,
};
