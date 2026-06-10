const BASE = '/api';
const TOKEN_KEY = 'wms_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export async function apiRequest<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options?.headers as Record<string, string>),
  };
  const isFormData = options?.body instanceof FormData;
  if (!isFormData && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  if (res.status === 401) {
    clearToken();
    if (!window.location.pathname.startsWith('/login')) {
      window.location.href = '/login';
    }
    throw new Error('Unauthorized');
  }
  if (!res.ok) {
    const err = await res.text();
    const generic500 =
      res.status === 500 &&
      (!err ||
        err.includes('Internal server error') ||
        err.includes('ECONNREFUSED') ||
        err.includes('connect ECONNREFUSED'));
    if (generic500) {
      throw new Error(
        `后端服务未启动或无法连接（${res.status} ${path}）。请先运行：cd wms-demo 后执行 docker compose up -d，再 cd backend && npm run start:dev`,
      );
    }
    throw new Error(`${res.status} ${path}: ${err || res.statusText}`);
  }
  return res.json();
}

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  warehouseId: string | null;
  roles: string[];
  permissions: string[];
  dataScopes: Array<{
    scopeType: string;
    warehouseId?: string | null;
    ownerId?: string | null;
  }>;
}

export interface Permission {
  id: string;
  code: string;
  name: string;
  module: string;
  action: string;
}

export interface Role {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  clientTypes: string[];
  _count?: { userRoles: number; rolePermissions: number };
  permissionIds?: string[];
  permissionCodes?: string[];
  dataScopes?: Array<{ scopeType: string; warehouseId?: string | null; ownerId?: string | null }>;
}

export interface SystemUser {
  id: string;
  username: string;
  displayName: string;
  warehouseId: string | null;
  isActive: boolean;
  userRoles: Array<{ role: { id: string; code: string; name: string } }>;
  roleIds?: string[];
}

export interface WorkflowDefinition {
  id: string;
  code: string;
  name: string;
  module: string;
  description?: string | null;
  triggerCondition?: string | null;
  isActive: boolean;
  nodes: Array<{
    id: string;
    nodeKey: string;
    name: string;
    assigneeRule: string;
    slaHours?: number | null;
  }>;
}

export interface WorkflowTask {
  id: string;
  status: string;
  comment?: string | null;
  dueAt?: string | null;
  instance: {
    id: string;
    businessType: string;
    businessId: string;
    status: string;
    context?: Record<string, unknown>;
    definition: { code: string; name: string };
  };
  node: { name: string };
}

export const authApi = {
  login: (username: string, password: string) =>
    apiRequest<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  me: () => apiRequest<{ data: AuthUser }>('/auth/me'),
};

export const systemApi = {
  listPermissions: () =>
    apiRequest<{ data: Permission[]; grouped: Record<string, Permission[]> }>('/system/permissions'),
  listRoles: () => apiRequest<{ data: Role[] }>('/system/roles'),
  getRole: (id: string) => apiRequest<{ data: Role }>(`/system/roles/${id}`),
  createRole: (body: Record<string, unknown>) =>
    apiRequest<{ data: Role }>('/system/roles', { method: 'POST', body: JSON.stringify(body) }),
  updateRole: (id: string, body: Record<string, unknown>) =>
    apiRequest<{ data: Role }>(`/system/roles/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteRole: (id: string) =>
    apiRequest<{ data: { id: string } }>(`/system/roles/${id}`, { method: 'DELETE' }),
  listUsers: (page = 1, pageSize = 20) =>
    apiRequest<{ data: SystemUser[]; total: number }>(`/system/users?page=${page}&pageSize=${pageSize}`),
  getUser: (id: string) => apiRequest<{ data: SystemUser }>(`/system/users/${id}`),
  createUser: (body: Record<string, unknown>) =>
    apiRequest<{ data: SystemUser }>('/system/users', { method: 'POST', body: JSON.stringify(body) }),
  updateUser: (id: string, body: Record<string, unknown>) =>
    apiRequest<{ data: SystemUser }>(`/system/users/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deactivateUser: (id: string) =>
    apiRequest<{ data: { id: string } }>(`/system/users/${id}`, { method: 'DELETE' }),
};

export const workflowApi = {
  listDefinitions: () => apiRequest<{ data: WorkflowDefinition[] }>('/workflow/definitions'),
  listTasks: (status = 'PENDING') =>
    apiRequest<{ data: WorkflowTask[] }>(`/workflow/tasks?status=${status}`),
  approveTask: (id: string, comment?: string) =>
    apiRequest(`/workflow/tasks/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ comment }),
    }),
  rejectTask: (id: string, comment?: string, reasonCode?: string) =>
    apiRequest(`/workflow/tasks/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ comment, reasonCode }),
    }),
};

export const auditApi = {
  listLogs: (page = 1, pageSize = 20) =>
    apiRequest<{ data: unknown[]; total: number }>(`/operation-logs?page=${page}&pageSize=${pageSize}`),
};

export function hasPermission(user: AuthUser | null, code: string): boolean {
  if (!user) return false;
  if (user.permissions.includes('*')) return true;
  return user.permissions.includes(code);
}
