import { createHash } from 'crypto';

export interface InventoryKeyInput {
  ownerId: string;
  locationId: string;
  ownerMaterialNo: string;
  batchNo?: string | null;
  goodsStatusCode: string;
  customerOrderNo?: string | null;
  cartonNo?: string | null;
  palletBarcode?: string | null;
  pidNo?: string | null;
  bondedType?: string | null;
  purchaseOrderNo?: string | null;
  factoryCode?: string | null;
  accountingNo?: string | null;
}

function norm(v?: string | null): string {
  return (v ?? '').trim();
}

export function buildInventoryKeyHash(input: InventoryKeyInput): string {
  const parts = [
    input.ownerId,
    input.locationId,
    norm(input.ownerMaterialNo),
    norm(input.batchNo),
    norm(input.goodsStatusCode),
    norm(input.customerOrderNo),
    norm(input.cartonNo),
    norm(input.palletBarcode),
    norm(input.pidNo),
    norm(input.bondedType),
    norm(input.purchaseOrderNo),
    norm(input.factoryCode),
    norm(input.accountingNo),
  ];
  return createHash('sha256').update(parts.join('\x1f')).digest('hex');
}
