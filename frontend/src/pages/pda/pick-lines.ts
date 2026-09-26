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

/** 从出库单 / 拣货任务解析作业任务 id，供 POST /api/work-tasks/:id/claim */
export function resolvePickWorkTaskIds(order: OutboundOrder): string[] {
  const explicit: string[] = [];
  if (order.workTaskId) explicit.push(order.workTaskId);
  for (const t of order.workTasks ?? []) {
    if (t.id) explicit.push(t.id);
  }
  for (const t of order.pickTasks ?? []) {
    if (t.workTaskId) explicit.push(t.workTaskId);
  }
  const uniqueExplicit = [...new Set(explicit.filter(Boolean))];
  if (uniqueExplicit.length) return uniqueExplicit;

  const tasks = order.pickTasks ?? [];
  const pending = tasks.filter((t) => t.status !== 'PICKED');
  const first = pending[0] ?? tasks[0];
  return first?.id ? [first.id] : [];
}
