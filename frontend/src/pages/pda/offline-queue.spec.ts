import { describe, expect, it } from 'vitest';
import {
  createMemoryStore,
  enqueuePdaWrite,
  flushOfflineQueue,
  isNetworkError,
  pendingOfflineCount,
} from '../../rf/offline-queue';

describe('offline-queue', () => {
  it('enqueues pick writes into the in-memory store', async () => {
    const store = createMemoryStore();
    await enqueuePdaWrite(
      {
        kind: 'scan-pick',
        method: 'POST',
        path: '/outbound-orders/o1/scan-pick',
        body: { pickTaskId: 't1' },
        idempotencyKey: 'pda-pick-o1-t1',
      },
      store,
    );
    expect(await pendingOfflineCount(store)).toBe(1);
  });

  it('flushes when request succeeds and treats 409 duplicate as success', async () => {
    const store = createMemoryStore();
    await enqueuePdaWrite(
      {
        kind: 'scan-pick',
        method: 'POST',
        path: '/outbound-orders/o1/scan-pick',
        body: { ok: true },
        idempotencyKey: 'k1',
      },
      store,
    );
    await enqueuePdaWrite(
      {
        id: 'dup',
        kind: 'scan-pick',
        method: 'POST',
        path: '/outbound-orders/o1/scan-pick',
        body: { ok: true },
        idempotencyKey: 'k2',
      },
      store,
    );

    let calls = 0;
    const result = await flushOfflineQueue({
      store,
      request: async () => {
        calls += 1;
        if (calls === 2) throw new Error('409 拣货任务已确认，防重复拣货');
        return { data: {} };
      },
    });
    expect(result.flushed).toBe(2);
    expect(await pendingOfflineCount(store)).toBe(0);
  });

  it('detects Failed to fetch as a network error', () => {
    expect(isNetworkError(new TypeError('Failed to fetch'))).toBe(true);
    expect(isNetworkError(new Error('400 bad request'))).toBe(false);
  });
});
