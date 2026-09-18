import { describe, expect, it, vi } from 'vitest';
import { PDA_MSG } from './pda-messages';
import {
  commitPickScan,
  createScanWedgeBuffer,
  emitScanToast,
  isPickComplete,
} from './pda-scan-commit';
import { createScanState, handleScan, type PickLineView } from './pick-scan-machine';

function line(
  partial: Partial<PickLineView> & Pick<PickLineView, 'id' | 'locationCode'>,
): PickLineView {
  return {
    skuBarcodes: ['690010010'],
    qty: 2,
    status: 'PENDING',
    scannedQty: 0,
    ...partial,
  };
}

describe('commitPickScan COMPLETE / all-done panel', () => {
  it('R4: COMPLETE machine rescan of same SKU warns duplicate and does not confirm', () => {
    const state = createScanState([
      line({
        id: 't1',
        locationCode: '01-01-06',
        status: 'PICKED',
        scannedQty: 2,
      }),
    ]);
    expect(isPickComplete(state, 'PICKED')).toBe(true);
    const result = commitPickScan('690010010', state, 'PICKED');
    expect(result.confirm).toBeUndefined();
    expect(result.toast).toEqual({ level: 'warn', message: PDA_MSG.DUPLICATE });
    expect(result.fieldError).toEqual({ field: 'sku', message: PDA_MSG.DUPLICATE });
  });

  it('R4: order PICKED still duplicates even if skuBarcodes were lost after reload', () => {
    const state = createScanState([
      line({
        id: 't1',
        locationCode: '01-01-06',
        skuBarcodes: [],
        status: 'PICKED',
        scannedQty: 2,
      }),
    ]);
    const result = commitPickScan('690010010', state, 'PICKED');
    expect(result.toast?.message).toBe(PDA_MSG.DUPLICATE);
    expect(result.confirm).toBeUndefined();
  });

  it('R4: page toast wiring emits warn duplicate (not success)', () => {
    const state = createScanState([
      line({
        id: 't1',
        locationCode: '01-01-06',
        status: 'PICKED',
        scannedQty: 2,
      }),
    ]);
    const result = commitPickScan('690010010', state, 'PICKED');
    const feedback = {
      success: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    };
    emitScanToast(result.toast, feedback);
    expect(feedback.warn).toHaveBeenCalledWith(PDA_MSG.DUPLICATE);
    expect(feedback.success).not.toHaveBeenCalled();
    expect(feedback.info).not.toHaveBeenCalled();
  });

  it('does not treat an in-progress qty scan as complete', () => {
    let state = createScanState([
      line({ id: 't1', locationCode: '01-01-06', skuBarcodes: ['690010010'], qty: 2 }),
    ]);
    state = handleScan(state, '01-01-06').state;
    const first = commitPickScan('690010010', state, 'PICKING');
    expect(first.confirm).toBeUndefined();
    expect(first.toast?.message).toBe(PDA_MSG.QTY_PROGRESS(1, 2));
  });
});

describe('createScanWedgeBuffer', () => {
  it('commits barcode when Enter arrives while focus is not an input', () => {
    const onCommit = vi.fn();
    const handler = createScanWedgeBuffer(onCommit);
    const button = { tagName: 'BUTTON' } as unknown as HTMLElement;
    for (const ch of '690010010') {
      handler(
        {
          key: ch,
          target: button,
          ctrlKey: false,
          altKey: false,
          metaKey: false,
          preventDefault() {},
          stopPropagation() {},
        } as unknown as KeyboardEvent,
      );
    }
    const enter = {
      key: 'Enter',
      target: button,
      ctrlKey: false,
      altKey: false,
      metaKey: false,
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
    };
    handler(enter as unknown as KeyboardEvent);
    expect(onCommit).toHaveBeenCalledWith('690010010');
    expect(enter.preventDefault).toHaveBeenCalled();
  });

  it('ignores keys typed into the scan input (page Input handles Enter)', () => {
    const onCommit = vi.fn();
    const handler = createScanWedgeBuffer(onCommit);
    const input = { tagName: 'INPUT' } as unknown as HTMLElement;
    handler({
      key: '6',
      target: input,
      ctrlKey: false,
      altKey: false,
      metaKey: false,
    } as unknown as KeyboardEvent);
    handler({
      key: 'Enter',
      target: input,
      ctrlKey: false,
      altKey: false,
      metaKey: false,
      preventDefault() {},
      stopPropagation() {},
    } as unknown as KeyboardEvent);
    expect(onCommit).not.toHaveBeenCalled();
  });
});
