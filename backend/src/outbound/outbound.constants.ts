/** docs/03 section 6 outbound order state machine */
export const OutboundOrderStatus = {
  DRAFT: 'DRAFT',
  ALLOC_PENDING: 'ALLOC_PENDING',
  SHORTAGE: 'SHORTAGE',
  PICK_PENDING: 'PICK_PENDING',
  PICKING: 'PICKING',
  PICKED: 'PICKED',
  VERIFIED: 'VERIFIED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;

export const OUTBOUND_REF_TYPE = 'OUTBOUND_ORDER';

export type OutboundOrderStatusType =
  (typeof OutboundOrderStatus)[keyof typeof OutboundOrderStatus];

export const PickTaskStatus = {
  PENDING: 'PENDING',
  PICKED: 'PICKED',
  CANCELLED: 'CANCELLED',
} as const;

/** inventory_transactions ref_type for outbound ship */
export const OUTBOUND_SHIP_REF_TYPE = 'OUTBOUND';
