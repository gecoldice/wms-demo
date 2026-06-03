/** docs/03 section 2 inbound order state machine */
export const InboundOrderStatus = {
  DRAFT: 'DRAFT',
  PENDING: 'PENDING',
  RECEIVING: 'RECEIVING',
  RECEIVED: 'RECEIVED',
  PUTAWAY: 'PUTAWAY',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;

export type InboundOrderStatusType =
  (typeof InboundOrderStatus)[keyof typeof InboundOrderStatus];

export const PutawayTaskStatus = {
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  CANCELLED: 'CANCELLED',
} as const;

/** docs/02 default receive goods status */
export const DEFAULT_RECEIVE_GOODS_STATUS = 'PENDING_QC';

export const PUTAWAY_STORAGE_STATUSES = new Set(['GOOD', 'QUALIFIED']);
