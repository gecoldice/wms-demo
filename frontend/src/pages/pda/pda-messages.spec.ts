import { describe, expect, it } from 'vitest';
import {
  PDA_MSG,
  isClaimConflictMessage,
  isDuplicatePickMessage,
  normalizeClaimMessage,
} from './pda-messages';

describe('claim message normalize', () => {
  it('unifies 抢单失败 copy', () => {
    expect(normalizeClaimMessage('任务已被他人领取')).toBe(PDA_MSG.CLAIMED);
    expect(normalizeClaimMessage('409: 任务已被占用')).toBe(PDA_MSG.CLAIMED);
    expect(normalizeClaimMessage('403: 作业任务已被认领')).toBe(PDA_MSG.CLAIMED);
    expect(isClaimConflictMessage('拣货任务已确认，防重复拣货')).toBe(false);
    expect(isClaimConflictMessage('请先认领作业任务后再执行')).toBe(false);
    expect(normalizeClaimMessage('库位不符')).toBe('库位不符');
  });
});

describe('duplicate pick message', () => {
  it('maps already-picked / duplicate scan copy', () => {
    expect(isDuplicatePickMessage('拣货任务已确认，防重复拣货')).toBe(true);
    expect(isDuplicatePickMessage('该行已完成')).toBe(true);
    expect(isDuplicatePickMessage('重复扫码')).toBe(true);
    expect(isDuplicatePickMessage('该商品本库位已拣完，请勿重复扫描')).toBe(true);
    expect(isDuplicatePickMessage(PDA_MSG.PICK_OK)).toBe(false);
    expect(isDuplicatePickMessage('请先扫描库位')).toBe(false);
  });
});
