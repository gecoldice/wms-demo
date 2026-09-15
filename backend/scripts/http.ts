/** Shared API helper for backend scripts (JWT after login). */
export const BASE = process.env.API_BASE ?? 'http://localhost:3000/api';

let token: string | null = null;

export function setToken(value: string | null) {
  token = value;
}

export async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) {
    const err = new Error(`${method} ${path} -> ${res.status}: ${text}`) as Error & {
      status: number;
      body: string;
    };
    err.status = res.status;
    err.body = text;
    throw err;
  }
  return text ? (JSON.parse(text) as T) : ({} as T);
}

export async function login(
  username = process.env.E2E_USER ?? 'admin',
  password = process.env.E2E_PASSWORD ?? 'admin123',
) {
  const res = await api<{ token: string }>('/auth/login', 'POST', { username, password });
  setToken(res.token);
  return res.token;
}

export async function apiExpectStatus(
  path: string,
  method: string,
  expected: number,
  body?: unknown,
): Promise<{ status: number; body: string }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (res.status !== expected) {
    throw new Error(`${method} ${path} expected ${expected} got ${res.status}: ${text}`);
  }
  return { status: res.status, body: text };
}
