const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export interface ApiResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface User {
  id: string;
  email: string;
  name: string | null;
}

export interface SessionData {
  token: string;
  user: User;
  expiresAt: string;
}

function getHeaders(customHeaders?: Record<string, string>): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('token') ?? '') : '';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return { ...headers, ...customHeaders };
}

export async function apiFetch<T = unknown>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers: getHeaders(options?.headers as Record<string, string>) });
  
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const error = new Error(`HTTP ${res.status}: ${text || res.statusText}`);
    (error as any).status = res.status;
    throw error;
  }
  
  return res.json() as Promise<T>;
}

export const api = {
  signIn: (email: string, password: string) =>
    apiFetch<ApiResult<SessionData>>('/auth/session', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  signUp: (email: string, password: string, name: string) =>
    apiFetch<ApiResult<SessionData>>('/auth/device', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    }),

  signOut: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },

  getLists: () =>
    apiFetch<ApiResult<any[]>>('/lists'),

  createList: (data: { name: string; description?: string; color?: string; emoji?: string }) =>
    apiFetch<ApiResult<any>>('/lists', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteList: (id: string) =>
    apiFetch<ApiResult<void>>(`/lists/${id}`, {
      method: 'DELETE',
    }),

  getTasks: (listId?: string) => {
    const params = listId ? `?listId=${encodeURIComponent(listId)}` : '';
    return apiFetch<ApiResult<any[]>>(`/tasks${params}`);
  },

  createTask: (data: { listId: string; content: string; priority?: number; dueDate?: string }) =>
    apiFetch<ApiResult<any>>('/tasks', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateTask: (id: string, data: { content?: string; completed?: boolean; priority?: number }) =>
    apiFetch<ApiResult<any>>(`/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  deleteTask: (id: string) =>
    apiFetch<ApiResult<void>>(`/tasks/${id}`, {
      method: 'DELETE',
    }),
};