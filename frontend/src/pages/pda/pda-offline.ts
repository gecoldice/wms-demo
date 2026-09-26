import {
  enqueuePdaWrite,
  flushOfflineQueue,
  getOfflineStore,
  isNetworkError,
  pendingOfflineCount,
  type PdaOfflineWrite,
  type PdaWriteKind,
} from '../../rf/offline-queue';
import { PDA_MSG, pdaFeedback } from './pdaFeedback';
import { outboundRequest } from '../outbound/api';

export { enqueuePdaWrite, flushOfflineQueue, isNetworkError, pendingOfflineCount };
export type { PdaOfflineWrite, PdaWriteKind };

let flushStarted = false;
let flushing = false;

async function doFlush() {
  if (flushing) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  flushing = true;
  try {
    const { flushed } = await flushOfflineQueue({
      request: (path, init) => outboundRequest(path, init),
    });
    if (flushed > 0) {
      pdaFeedback.success(PDA_MSG.OFFLINE_FLUSHED);
    }
  } catch {
    /* 保持队列，下次 online 再试 */
  } finally {
    flushing = false;
  }
}

/** 监听 online，自动 flush IndexedDB 离线写队列 */
export function startPdaOfflineSync() {
  if (flushStarted || typeof window === 'undefined') return;
  flushStarted = true;
  window.addEventListener('online', () => {
    void doFlush();
  });
  if (navigator.onLine) {
    void doFlush();
  }
}

export async function enqueuePickWrite(input: {
  kind: Extract<PdaWriteKind, 'scan-pick' | 'pick'>;
  path: string;
  body: unknown;
  idempotencyKey: string;
}): Promise<void> {
  await enqueuePdaWrite({
    kind: input.kind,
    method: 'POST',
    path: input.path,
    body: input.body,
    idempotencyKey: input.idempotencyKey,
  });
  pdaFeedback.warn(PDA_MSG.OFFLINE_QUEUED);
}
