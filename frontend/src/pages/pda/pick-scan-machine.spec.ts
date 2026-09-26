import { describe, expect, it } from 'vitest';
import { PDA_MSG } from './pda-messages';
import {
  createScanState,
  handleScan,
  type PickLineView,
} from './pick-scan-machine';
import { pickOrderSearch, resolvePickWorkTaskIds } from './pick-lines';
import type { OutboundOrder, PickTask } from '../outbound/api';

function line(partial: Partial<PickLineView> & Pick<PickLineView, 'id' | 'locationCode'>): PickLineView {
  return {
    skuBarcodes: ['690010003'],
    qty: 1,
    status: 'PENDING',
    scannedQty: 0,
    ...partial,
  };
}

describe('pickOrderSearch', () => {
  it('writes the same orderId as deep link', () => {
    expect(pickOrderSearch('abc-123')).toEqual({ orderId: 'abc-123' });
  });
});

describe('resolvePickWorkTaskIds', () => {
  const task = (partial: Partial<PickTask> & Pick<PickTask, 'id'>): PickTask => ({
    outboundOrderId: 'o1',
    lineId: 'l1',
    inventoryId: 'i1',
    locationId: 'loc1',
    qty: '1',
    status: 'PENDING',
    ...partial,
  });

  const order = (partial: Partial<OutboundOrder>): OutboundOrder => ({
    id: 'o1',
    ownerId: 'own',
    orderNo: 'OB001',
    warehouseId: 'w1',
    status: 'PICKING',
    lines: [],
    ...partial,
  });

  it('uses explicit workTaskId on the order', () => {
    expect(
      resolvePickWorkTaskIds(
        order({
          workTaskId: 'wt-order',
          pickTasks: [task({ id: 'pt1' })],
        }),
      ),
    ).toEqual(['wt-order']);
  });

  it('uses pick task workTaskId when present', () => {
    expect(
      resolvePickWorkTaskIds(
        order({
          pickTasks: [task({ id: 'pt1', workTaskId: 'wt-line', status: 'PENDING' })],
        }),
      ),
    ).toEqual(['wt-line']);
  });

  it('falls back to first pending pick task id', () => {
    expect(
      resolvePickWorkTaskIds(
        order({
          pickTasks: [
            task({ id: 'pt-picked', status: 'PICKED' }),
            task({ id: 'pt-pending', status: 'PENDING' }),
          ],
        }),
      ),
    ).toEqual(['pt-pending']);
  });
});

describe('handleScan', () => {
  it('P1-2: SKU before location prompts 请先扫描库位 and keeps location focus', () => {
    const state = createScanState([
      line({ id: 't1', locationCode: '01-01-06', skuBarcodes: ['690010003'] }),
    ]);
    const result = handleScan(state, '690010003');
    expect(result.focus).toBe('location');
    expect(result.fieldError?.message).toBe(PDA_MSG.NEED_LOCATION);
    expect(result.toast?.message).toBe(PDA_MSG.NEED_LOCATION);
    expect(result.state.phase).toBe('NEED_LOCATION');
    expect(result.state.lockedLocation).toBeNull();
  });

  it('location then sku qty=1 confirms', () => {
    let state = createScanState([
      line({ id: 't1', locationCode: '01-01-06', skuBarcodes: ['690010003'] }),
    ]);
    const loc = handleScan(state, '01-01-06');
    expect(loc.state.phase).toBe('NEED_SKU');
    expect(loc.focus).toBe('sku');
    state = loc.state;
    const sku = handleScan(state, '690010003');
    expect(sku.confirm).toEqual({
      taskId: 't1',
      locationCode: '01-01-06',
      skuBarcode: '690010003',
      pickedQty: 1,
    });
  });

  it('P2-2: qty>1 accumulates per scan then confirms at full qty', () => {
    let state = createScanState([
      line({
        id: 't1',
        locationCode: '01-01-06',
        skuBarcodes: ['690010003'],
        qty: 2,
      }),
    ]);
    state = handleScan(state, '01-01-06').state;
    const first = handleScan(state, '690010003');
    expect(first.confirm).toBeUndefined();
    expect(first.qtyProgress).toEqual({ taskId: 't1', scanned: 1, required: 2 });
    expect(first.toast?.message).toBe(PDA_MSG.QTY_PROGRESS(1, 2));
    expect(first.focus).toBe('sku');
    const second = handleScan(first.state, '690010003');
    expect(second.confirm?.pickedQty).toBe(2);
    expect(second.qtyProgress?.scanned).toBe(2);
  });

  it('R4: extra scan after line is full does not confirm and warns 已拣完', () => {
    let state = createScanState([
      line({
        id: 't1',
        locationCode: '01-01-06',
        skuBarcodes: ['690010003'],
        qty: 2,
      }),
    ]);
    state = handleScan(state, '01-01-06').state;
    state = handleScan(state, '690010003').state;
    const full = handleScan(state, '690010003');
    expect(full.confirm?.pickedQty).toBe(2);
    const extra = handleScan(full.state, '690010003');
    expect(extra.confirm).toBeUndefined();
    expect(extra.toast?.message).toBe(PDA_MSG.DUPLICATE);
    expect(extra.toast?.level).toBe('warn');
    expect(extra.fieldError?.message).toBe(PDA_MSG.DUPLICATE);
  });

  it('R4: extra scan when order already COMPLETE is duplicate not success', () => {
    const state = createScanState([
      line({
        id: 't1',
        locationCode: '01-01-06',
        skuBarcodes: ['690010003'],
        qty: 2,
        status: 'PICKED',
        scannedQty: 2,
      }),
    ]);
    expect(state.phase).toBe('COMPLETE');
    const extra = handleScan(state, '690010003');
    expect(extra.confirm).toBeUndefined();
    expect(extra.toast?.message).toBe(PDA_MSG.DUPLICATE);
    expect(extra.toast?.level).not.toBe('success');
  });

  it('R4: COMPLETE panel unknown/lost barcode still warns duplicate', () => {
    const state = createScanState([
      line({
        id: 't1',
        locationCode: '01-01-06',
        skuBarcodes: [],
        qty: 2,
        status: 'PICKED',
        scannedQty: 2,
      }),
    ]);
    const extra = handleScan(state, '690010010');
    expect(extra.confirm).toBeUndefined();
    expect(extra.toast?.message).toBe(PDA_MSG.DUPLICATE);
    expect(extra.fieldError?.message).toBe(PDA_MSG.DUPLICATE);
  });

  it('wrong location shows 库位不符', () => {
    const state = createScanState([
      line({ id: 't1', locationCode: '01-01-06', skuBarcodes: ['690010003'] }),
    ]);
    const result = handleScan(state, '01-99-99');
    expect(result.fieldError?.field).toBe('location');
    expect(result.fieldError?.message).toContain('库位不符');
  });

  it('wrong sku after location lock', () => {
    let state = createScanState([
      line({ id: 't1', locationCode: '01-01-06', skuBarcodes: ['690010003'] }),
    ]);
    state = handleScan(state, '01-01-06').state;
    const result = handleScan(state, '999999');
    expect(result.fieldError?.message).toBe(PDA_MSG.WRONG_SKU);
    expect(result.focus).toBe('sku');
  });

  it('P2-1: repeat scan of completed line keeps sku focus', () => {
    const state = createScanState([
      line({
        id: 't1',
        locationCode: '01-01-06',
        skuBarcodes: ['690010003'],
        status: 'PICKED',
        scannedQty: 1,
      }),
      line({
        id: 't2',
        locationCode: '01-01-06',
        skuBarcodes: ['690010004'],
        qty: 1,
      }),
    ]);
    const locked = handleScan(state, '01-01-06');
    const result = handleScan(locked.state, '690010003');
    expect(result.toast?.message).toBe(PDA_MSG.DUPLICATE);
    expect(result.focus).toBe('sku');
  });

  it('cross-location: scanning next location switches lock', () => {
    let state = createScanState([
      line({ id: 't1', locationCode: '01-01-06', skuBarcodes: ['690010003'] }),
      line({ id: 't2', locationCode: '01-02-02', skuBarcodes: ['690010004'] }),
    ]);
    state = handleScan(state, '01-01-06').state;
    const switched = handleScan(state, '01-02-02');
    expect(switched.state.lockedLocation).toBe('01-02-02');
    expect(switched.focus).toBe('sku');
  });

  it('multi barcode matches company material no', () => {
    let state = createScanState([
      line({
        id: 't1',
        locationCode: '01-10-01',
        skuBarcodes: ['690010010', 'MAT-10'],
      }),
    ]);
    state = handleScan(state, '01-10-01').state;
    const result = handleScan(state, 'MAT-10');
    expect(result.confirm?.taskId).toBe('t1');
  });
});
