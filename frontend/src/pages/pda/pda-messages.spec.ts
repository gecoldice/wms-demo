import { describe, expect, it } from 'vitest';
import { PDA_MSG, isClaimConflictMessage, normalizeClaimMessage } from './pda-messages';

describe('claim message normalize', () => {
  it('unifies 抢单失败 copy', () => {
    expect(normalizeClaimMessage('任务已被他人领取')).toBe(PDA_MSG.CLAIMED);
    expect(normalizeClaimMessage('409: 任务已被占用')).toBe(PDA_MSG.CLAIMED);
    expect(isClaimConflictMessage('拣货任务已确认，防重复拣货')).toBe(false);
    expect(normalizeClaimMessage('库位不符')).toBe('库位不符');
  });
});
