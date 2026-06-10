import type { InboundOrder, PutawayTask } from './api';

export function canRevertToEdit(order: InboundOrder): boolean {
  if (!['PENDING', 'RECEIVING'].includes(order.status)) return false;
  return order.lines.every((l) => Number(l.receivedQty) === 0);
}

export function canEditOrder(order: InboundOrder): boolean {
  return order.status === 'DRAFT' || canRevertToEdit(order);
}

export function isReceiveActive(order: InboundOrder): boolean {
  return ['PENDING', 'RECEIVING'].includes(order.status);
}

/** 是否仍有待确认的上架任务 */
export function hasPendingPutaway(order: InboundOrder): boolean {
  const tasks = order.putawayTasks ?? [];
  return tasks.some((t) => t.status === 'PENDING');
}

/** 列表页是否显示「上架」入口（无完整子表时用状态判断） */
export function showPutawayLink(order: InboundOrder): boolean {
  return ['RECEIVED', 'PUTAWAY'].includes(order.status);
}

/** 是否需要上架（已收货但未全部上架完成，需完整 order 数据） */
export function needsPutaway(order: InboundOrder): boolean {
  if (order.status === 'COMPLETED') return false;
  if (!['RECEIVED', 'PUTAWAY'].includes(order.status)) return false;
  if (!order.receiveLines?.length) return true;
  if (hasPendingPutaway(order)) return true;
  return (order.putawayTasks?.length ?? 0) === 0;
}

export function putawaySummary(tasks: PutawayTask[]): { pending: number; confirmed: number } {
  return {
    pending: tasks.filter((t) => t.status === 'PENDING').length,
    confirmed: tasks.filter((t) => t.status === 'CONFIRMED').length,
  };
}
