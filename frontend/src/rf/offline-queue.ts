/** IndexedDB 离线写队列。库名需与实测 `wms-rf-offline` 对齐。 */

export const OFFLINE_DB_NAME = 'wms-rf-offline';
export const OFFLINE_STORE = 'writes';
const DB_VERSION = 1;

export type PdaWriteKind =
  | 'scan-pick'
  | 'pick'
  | 'verify'
  | 'stocktake'
  | 'transfer';

export interface PdaOfflineWrite {
  id: string;
  kind: PdaWriteKind;
  method: 'POST' | 'PUT' | 'PATCH';
  path: string;
  body: unknown;
  idempotencyKey: string;
  createdAt: number;
  retries: number;
  lastError?: string;
}

export interface OfflineStore {
  put(entry: PdaOfflineWrite): Promise<void>;
  getAll(): Promise<PdaOfflineWrite[]>;
  delete(id: string): Promise<void>;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(OFFLINE_DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(OFFLINE_STORE)) {
        db.createObjectStore(OFFLINE_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('indexedDB open failed'));
  });
}

export function createIndexedDbStore(): OfflineStore {
  return {
    async put(entry) {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(OFFLINE_STORE, 'readwrite');
        tx.objectStore(OFFLINE_STORE).put(entry);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    },
    async getAll() {
      const db = await openDb();
      const rows = await new Promise<PdaOfflineWrite[]>((resolve, reject) => {
        const tx = db.transaction(OFFLINE_STORE, 'readonly');
        const req = tx.objectStore(OFFLINE_STORE).getAll();
        req.onsuccess = () => resolve((req.result as PdaOfflineWrite[]) ?? []);
        req.onerror = () => reject(req.error);
      });
      db.close();
      return rows.sort((a, b) => a.createdAt - b.createdAt);
    },
    async delete(id) {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(OFFLINE_STORE, 'readwrite');
        tx.objectStore(OFFLINE_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    },
  };
}

export function createMemoryStore(seed: PdaOfflineWrite[] = []): OfflineStore {
  const map = new Map<string, PdaOfflineWrite>(seed.map((e) => [e.id, e]));
  return {
    async put(entry) {
      map.set(entry.id, entry);
    },
    async getAll() {
      return [...map.values()].sort((a, b) => a.createdAt - b.createdAt);
    },
    async delete(id) {
      map.delete(id);
    },
  };
}

let defaultStore: OfflineStore | null = null;

export function getOfflineStore(): OfflineStore {
  if (!defaultStore) {
    defaultStore = typeof indexedDB === 'undefined' ? createMemoryStore() : createIndexedDbStore();
  }
  return defaultStore;
}

/** 测试用：替换默认 store */
export function setOfflineStoreForTests(store: OfflineStore | null) {
  defaultStore = store;
}

export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    err instanceof TypeError ||
    /failed to fetch|networkerror|load failed|err_internet_disconnected|offline/i.test(
      msg,
    )
  );
}

export async function enqueuePdaWrite(
  input: Omit<PdaOfflineWrite, 'id' | 'createdAt' | 'retries'> & { id?: string },
  store: OfflineStore = getOfflineStore(),
): Promise<PdaOfflineWrite> {
  const entry: PdaOfflineWrite = {
    id: input.id ?? `${input.kind}-${input.idempotencyKey}`,
    kind: input.kind,
    method: input.method,
    path: input.path,
    body: input.body,
    idempotencyKey: input.idempotencyKey,
    createdAt: Date.now(),
    retries: 0,
  };
  await store.put(entry);
  return entry;
}

export interface FlushDeps {
  request: (path: string, init: RequestInit) => Promise<unknown>;
  store?: OfflineStore;
  onItem?: (entry: PdaOfflineWrite, ok: boolean, error?: string) => void;
}

export async function flushOfflineQueue(deps: FlushDeps): Promise<{
  flushed: number;
  failed: number;
}> {
  const store = deps.store ?? getOfflineStore();
  const items = await store.getAll();
  let flushed = 0;
  let failed = 0;
  for (const item of items) {
    try {
      await deps.request(item.path, {
        method: item.method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.body),
      });
      await store.delete(item.id);
      flushed += 1;
      deps.onItem?.(item, true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const duplicate = /409|idempotency|已确认|防重复/.test(msg);
      if (duplicate) {
        await store.delete(item.id);
        flushed += 1;
        deps.onItem?.(item, true);
        continue;
      }
      if (isNetworkError(err)) {
        failed += 1;
        deps.onItem?.(item, false, msg);
        break;
      }
      item.retries += 1;
      item.lastError = msg;
      await store.put(item);
      failed += 1;
      deps.onItem?.(item, false, msg);
    }
  }
  return { flushed, failed };
}

export async function pendingOfflineCount(
  store: OfflineStore = getOfflineStore(),
): Promise<number> {
  return (await store.getAll()).length;
}
