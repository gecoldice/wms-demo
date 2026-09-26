import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearInflightGets, fetchWithRetry, HttpError, parseNestMessage } from './retry-fetch';

afterEach(() => {
  clearInflightGets();
});

describe('retry-fetch', () => {
  it('parses Nest throttler JSON', () => {
    expect(
      parseNestMessage(
        JSON.stringify({ statusCode: 429, message: 'ThrottlerException: Too Many Requests' }),
      ),
    ).toContain('Too Many Requests');
  });

  it('retries 429 then succeeds', async () => {
    let n = 0;
    const fetchImpl = vi.fn(async () => {
      n += 1;
      if (n < 3) {
        return new Response('Too Many Requests', {
          status: 429,
          headers: { 'Retry-After': '0' },
        });
      }
      return new Response(JSON.stringify({ data: { ok: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    const onRetry = vi.fn();
    const res = await fetchWithRetry<{ data: { ok: boolean } }>(
      '/api/outbound-orders',
      { method: 'GET' },
      { fetchImpl: fetchImpl as unknown as typeof fetch, onRetry },
    );
    expect(res.data.ok).toBe(true);
    expect(n).toBe(3);
    expect(onRetry).toHaveBeenCalled();
  });

  it('maps exhausted 429 to readable error', async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(JSON.stringify({ message: 'ThrottlerException: Too Many Requests' }), {
          status: 429,
          headers: { 'Retry-After': '0' },
        }),
    );
    await expect(
      fetchWithRetry('/api/outbound-orders', { method: 'GET' }, {
        fetchImpl: fetchImpl as unknown as typeof fetch,
        maxRetries: 1,
      }),
    ).rejects.toBeInstanceOf(HttpError);
  });

  it('coalesces concurrent GET', async () => {
    let n = 0;
    const fetchImpl = vi.fn(async () => {
      n += 1;
      await new Promise((r) => setTimeout(r, 10));
      return new Response(JSON.stringify({ data: [n] }), { status: 200 });
    });
    const a = fetchWithRetry('/api/outbound-orders', { method: 'GET' }, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const b = fetchWithRetry('/api/outbound-orders', { method: 'GET' }, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const [ra, rb] = await Promise.all([a, b]);
    expect(ra).toEqual(rb);
    expect(n).toBe(1);
  });
});
