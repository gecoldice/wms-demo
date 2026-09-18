import type { OutboundOrder, PickTask } from '../outbound/api';
import type { PickLineView } from './pick-scan-machine';

export function taskLocationCode(task: PickTask): string {
  return task.inventory?.location?.code ?? '';
}

export function taskSkuBarcodes(task: PickTask, order?: OutboundOrder | null): string[] {
  const codes = new Set<string>();
  const sku = task.inventory?.sku;
  if (sku?.barcode) codes.add(sku.barcode);
  if (sku?.companyMaterialNo) codes.add(sku.companyMaterialNo);
  if (sku?.materialNo) codes.add(sku.materialNo);
  if (task.inventory?.ownerMaterialNo) codes.add(task.inventory.ownerMaterialNo);
  if (task.inventory?.cartonNo) codes.add(task.inventory.cartonNo);
  const line = order?.lines.find((l) => l.id === task.lineId);
  if (line?.ownerMaterialNo) codes.add(line.ownerMaterialNo);
  return [...codes].filter(Boolean);
}

export function toPickLines(
  order: OutboundOrder | null,
  scannedQtyByTask?: Record<string, number>,
): PickLineView[] {
  if (!order?.pickTasks) return [];
  return order.pickTasks.map((t) => {
    const qty = Number(t.qty);
    const picked = t.status === 'PICKED';
    return {
      id: t.id,
      locationCode: taskLocationCode(t),
      skuBarcodes: taskSkuBarcodes(t, order),
      skuName: t.inventory?.sku?.nameCn,
      qty,
      status: t.status,
      scannedQty: picked ? qty : scannedQtyByTask?.[t.id] ?? 0,
    };
  });
}

export function pickOrderSearch(orderId: string): { orderId: string } {
  return { orderId };
}
