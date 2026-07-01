const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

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

export interface Tag {
  id: string;
  name: string;
  color: string | null;
}

export interface TaskItem {
  id: string;
  listId: string;
  content: string;
  notes: string | null;
  completed: boolean;
  completedAt: string | null;
  dueDate: string | null;
  priority: number | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  tags: Tag[];
}

export interface ListItem {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  emoji: string | null;
  cover: string | null;
  isFavorite: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  taskCount: number;
  openTaskCount: number;
}

export interface SearchResult {
  tasks: Array<{
    id: string;
    content: string;
    notes: string | null;
    dueDate: string | null;
    priority: number | null;
    completed: boolean;
    listId: string;
    listName: string;
  }>;
  lists: Array<{
    id: string;
    name: string;
    emoji: string | null;
    color: string | null;
  }>;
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
    (error as Error & { status: number }).status = res.status;
    throw error;
  }
  return res.json() as Promise<T>;
}

export const api = {
  demoSignIn: () =>
    apiFetch<ApiResult<SessionData>>('/auth/demo', { method: 'POST' }),

  signOut: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },

  getLists: () =>
    apiFetch<ApiResult<ListItem[]>>('/lists'),

  createList: (data: { name: string; description?: string; color?: string; emoji?: string; cover?: string; isFavorite?: boolean }) =>
    apiFetch<ApiResult<ListItem>>('/lists', { method: 'POST', body: JSON.stringify(data) }),

  updateList: (id: string, data: Partial<{ name: string; description: string; color: string; emoji: string; cover: string; isFavorite: boolean }>) =>
    apiFetch<ApiResult<ListItem>>(`/lists/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  deleteList: (id: string) =>
    apiFetch<ApiResult<{ id: string }>>(`/lists/${id}`, { method: 'DELETE' }),

  getTasks: (listId?: string) => {
    const params = listId ? `?listId=${encodeURIComponent(listId)}` : '';
    return apiFetch<ApiResult<TaskItem[]>>(`/tasks${params}`);
  },

  createTask: (data: { listId: string; content: string; priority?: number; dueDate?: string }) =>
    apiFetch<ApiResult<TaskItem>>('/tasks', { method: 'POST', body: JSON.stringify(data) }),

  updateTask: (id: string, data: Partial<{ content: string; completed: boolean; priority: number; dueDate: string | null }>) =>
    apiFetch<ApiResult<TaskItem>>(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  deleteTask: (id: string) =>
    apiFetch<ApiResult<{ id: string }>>(`/tasks/${id}`, { method: 'DELETE' }),

  getTags: () =>
    apiFetch<ApiResult<Tag[]>>('/tags'),

  createTag: (name: string, color?: string) =>
    apiFetch<ApiResult<Tag>>('/tags', { method: 'POST', body: JSON.stringify({ name, color }) }),

  deleteTag: (id: string) =>
    apiFetch<void>(`/tags/${id}`, { method: 'DELETE' }),

  assignTag: (taskId: string, tagId: string) =>
    apiFetch<void>(`/tasks/${taskId}/tags/${tagId}`, { method: 'POST' }),

  removeTag: (taskId: string, tagId: string) =>
    apiFetch<void>(`/tasks/${taskId}/tags/${tagId}`, { method: 'DELETE' }),

  search: (q: string) =>
    apiFetch<SearchResult>(`/search?q=${encodeURIComponent(q)}`),

  aiStatus: () =>
    apiFetch<{ enabled: boolean; model: string | null }>('/ai/status'),

  aiParse: (text: string) =>
    apiFetch<{ parsed: ParsedTask; usedAi: boolean }>('/ai/parse', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  aiSuggest: (task: string) =>
    apiFetch<{ suggestion: TaskSuggestion; usedAi: boolean }>('/ai/suggest', {
      method: 'POST',
      body: JSON.stringify({ task }),
    }),

  aiSearch: (q: string) =>
    apiFetch<{ results: SemanticResult[] }>(`/ai/search?q=${encodeURIComponent(q)}`),

  getAttachments: (listId: string) =>
    apiFetch<Attachment[]>(`/lists/attachments/list/${listId}`),

  createUploadTarget: (listId: string, fileName: string) =>
    apiFetch<{ uploadUrl: string; publicUrl: string; storageKey: string }>('/lists/attachments/upload-target', {
      method: 'POST', body: JSON.stringify({ listId, fileName }),
    }),

  createAttachment: (data: { id: string; listId: string; fileName: string; contentType: string; sizeBytes: number; storageKey: string }) =>
    apiFetch<Attachment>('/lists/attachments', { method: 'POST', body: JSON.stringify(data) }),

  deleteAttachment: (id: string) =>
    apiFetch<{ success: boolean; data: { id: string } }>(`/lists/attachments/${id}`, { method: 'DELETE' }),

  getSharedLists: () =>
    apiFetch<SharedList[]>('/lists/shared-list'),

  createSharedList: (data: { name: string; description?: string; memberUserIds?: string[] }) =>
    apiFetch<SharedList>('/lists/shared-list', { method: 'POST', body: JSON.stringify(data) }),

  addSharedListMember: (listId: string, userId: string, role?: 'editor' | 'viewer') =>
    apiFetch<SharedList>(`/lists/shared-list/${listId}/members`, { method: 'POST', body: JSON.stringify({ userId, role }) }),

  removeSharedListMember: (listId: string, memberUserId: string) =>
    apiFetch<{ success: boolean }>(`/lists/shared-list/${listId}/members/${memberUserId}`, { method: 'DELETE' }),

  createSession: (provider: 'google' | 'apple', token: string, email?: string, name?: string) =>
    apiFetch<ApiResult<SessionData>>('/auth/session', { method: 'POST', body: JSON.stringify({ provider, token, email, name }) }),
};

export interface Attachment {
  id: string;
  listId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  storageKey: string;
  createdAt: string;
}

export interface SharedListMember {
  userId: string;
  role: 'owner' | 'editor' | 'viewer';
  addedAt: string;
}

export interface SharedList {
  id: string;
  ownerUserId: string;
  name: string;
  description: string | null;
  archived: boolean;
  members: SharedListMember[];
  createdAt: string;
  updatedAt: string;
}

export interface ParsedTask {
  title: string;
  notes: string | null;
  dueDate: string | null;
  priority: number;
  listName: string | null;
  tags: string[];
  confidence: number;
  rationale: string;
}

export interface TaskSuggestion {
  dueDate: string | null;
  priority: number;
  listName: string | null;
  tags: string[];
  reasoning: string;
}

export interface SemanticResult {
  taskId: string;
  content: string;
  listId: string;
  listName: string;
  score: number;
}
