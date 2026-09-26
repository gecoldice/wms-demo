export class HttpError extends Error {
  status: number;
  body: string;
  constructor(status: number, path: string, body: string, friendly: string) {
    super(friendly || `${status} ${path}: ${body}`);
    this.name = 'HttpError';
    this.status = status;
    this.body = body;
  }
}

export function parseNestMessage(body: string): string {
  const trimmed = body.trim();
  if (!trimmed) return '';
  try {
    const json = JSON.parse(trimmed) as { message?: string | string[] };
    if (Array.isArray(json.message)) return json.message.join('; ');
    if (typeof json.message === 'string') return json.message;
  } catch {
    /* plain text */
  }
  return trimmed;
}

export function isRateLimited(err: unknown): boolean {
  if (err instanceof HttpError) return err.status === 429;
  return /429|too many requests|throttler/i.test(String(err));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryAfterMs(res: Response, attempt: number): number {
  const header = res.headers.get('Retry-After');
  if (header) {
    const sec = Number(header);
    if (Number.isFinite(sec) && sec >= 0) return Math.min(sec * 1000, 8000);
  }
  return Math.min(400 * 2 ** attempt, 4000);
}

export interface RetryFetchOptions {
  fetchImpl?: typeof fetch;
  maxRetries?: number;
  onRetry?: (info: { attempt: number; waitMs: number }) => void;
}

const inflightGets = new Map<string, Promise<unknown>>();

export async function fetchWithRetry<T>(
  path: string,
  init: RequestInit | undefined,
  opts: RetryFetchOptions = {},
): Promise<T> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const maxRetries = opts.maxRetries ?? 3;
  const method = (init?.method ?? 'GET').toUpperCase();
  const coalesceKey = method === 'GET' ? path : '';

  const run = async (): Promise<T> => {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const res = await fetchImpl(path, init);
      if (res.status === 429 && attempt < maxRetries) {
        const waitMs = retryAfterMs(res, attempt);
        opts.onRetry?.({ attempt: attempt + 1, waitMs });
        await sleep(waitMs);
        continue;
      }
      if (!res.ok) {
        const body = await res.text();
        const nest = parseNestMessage(body);
        const friendly =
          res.status === 429
            ? '请求过于频繁，请稍后再试'
            : nest || `${res.status} ${path}: ${body || res.statusText}`;
        throw new HttpError(res.status, path, body, friendly);
      }
      if (res.status === 204) return undefined as T;
      return (await res.json()) as T;
    }
    throw lastErr instanceof Error ? lastErr : new Error('请求过于频繁，请稍后再试');
  };

  if (!coalesceKey) return run();
  const existing = inflightGets.get(coalesceKey);
  if (existing) return existing as Promise<T>;
  const pending = run().finally(() => inflightGets.delete(coalesceKey));
  inflightGets.set(coalesceKey, pending);
  return pending;
}

/** 测试用 */
export function clearInflightGets() {
  inflightGets.clear();
}
