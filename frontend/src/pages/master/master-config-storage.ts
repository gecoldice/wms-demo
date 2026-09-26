import { getToken } from '../../auth/api';

const API_BASE = '/api/master-config';

function authHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const MASTER_CONFIG_PREFIXES = [
  'product-category-',
  'brand-category-',
  'status-category-',
  'unit-config-',
  'warehouse-',
  'barcode-rule-',
];

const syncQueue = new Map<string, string>();
let syncTimer: ReturnType<typeof setTimeout> | null = null;

export function isMasterConfigStorageKey(key: string): boolean {
  return MASTER_CONFIG_PREFIXES.some((p) => key.startsWith(p));
}

export function masterStorageGetItem(key: string): string | null {
  return localStorage.getItem(key);
}

export function masterStorageSetItem(key: string, value: string): void {
  localStorage.setItem(key, value);
  if (!isMasterConfigStorageKey(key)) return;
  syncQueue.set(key, value);
  if (!syncTimer) {
    syncTimer = setTimeout(() => {
      void flushMasterConfigSync();
    }, 300);
  }
}

function parseStoredValue(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

function serializeForLocalStorage(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value);
}

function collectLocalMasterConfig(): Record<string, unknown> {
  const entries: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !isMasterConfigStorageKey(key)) continue;
    const raw = localStorage.getItem(key);
    if (raw == null) continue;
    entries[key] = parseStoredValue(raw);
  }
  return entries;
}

async function flushMasterConfigSync(): Promise<void> {
  syncTimer = null;
  const batch = new Map(syncQueue);
  syncQueue.clear();
  await Promise.all(
    [...batch.entries()].map(async ([key, raw]) => {
      try {
        await fetch(`${API_BASE}/${encodeURIComponent(key)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
          },
          body: JSON.stringify({ value: parseStoredValue(raw) }),
        });
      } catch {
        syncQueue.set(key, raw);
      }
    }),
  );
  if (syncQueue.size > 0 && !syncTimer) {
    syncTimer = setTimeout(() => {
      void flushMasterConfigSync();
    }, 2000);
  }
}

/** 应用启动时从数据库恢复主数据配置到 localStorage */
export async function bootstrapMasterConfig(): Promise<void> {
  try {
    const res = await fetch(API_BASE, { headers: authHeaders() });
    if (!res.ok) return;
    const json = (await res.json()) as { data?: Record<string, unknown> };
    const serverData = json.data ?? {};
    const serverKeys = Object.keys(serverData);

    if (serverKeys.length === 0) {
      const localEntries = collectLocalMasterConfig();
      if (Object.keys(localEntries).length === 0) return;
      await fetch(`${API_BASE}/bulk`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ entries: localEntries }),
      });
      return;
    }

    for (const [key, value] of Object.entries(serverData)) {
      localStorage.setItem(key, serializeForLocalStorage(value));
    }
  } catch {
    // 后端不可用时继续使用浏览器本地缓存
  }
}

export async function flushMasterConfigNow(): Promise<void> {
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !isMasterConfigStorageKey(key)) continue;
    const raw = localStorage.getItem(key);
    if (raw != null) syncQueue.set(key, raw);
  }
  await flushMasterConfigSync();
}
