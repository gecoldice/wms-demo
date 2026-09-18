/** PDA 拣货统一文案（扫描引导 / 抢单 / 离线 / 节流） */
export const PDA_MSG = {
  NEED_LOCATION: '请先扫描库位',
  WRONG_LOCATION: (expected?: string) =>
    expected ? `库位不符，请前往 ${expected}` : '库位不符',
  WRONG_SKU: '商品条码与单据 SKU 不一致',
  DUPLICATE: '该商品本库位已拣完，请勿重复扫描',
  CLAIMED: '任务已被他人领取',
  OFFLINE_QUEUED: '已写入离线队列',
  OFFLINE_FLUSHED: '离线队列已同步',
  RATE_LIMIT: '请求过于频繁，请稍后再试',
  RATE_LIMIT_RETRY: '请求过于频繁，正在重试…',
  ALL_DONE: '全部拣货完成',
  PICK_OK: '扫码拣货成功',
  QTY_PROGRESS: (scanned: number, qty: number) => `已扫 ${scanned} / 应拣 ${qty}`,
  LOAD_FAILED: '任务加载失败，请重试',
  ORDER_DONE: '本单已拣完',
} as const;

export function isClaimConflictMessage(raw: string): boolean {
  return /任务已被他人领取|已被他人领取|已被领取|已被占用|已被持有|已被认领/.test(
    raw,
  );
}

export function isDuplicatePickMessage(raw: string): boolean {
  return /已确认|防重复|已拣完|重复扫|该行已完成|请勿重复|already.?picked/i.test(
    raw,
  );
}

export function normalizeClaimMessage(raw: string): string {
  return isClaimConflictMessage(raw) ? PDA_MSG.CLAIMED : raw;
}
