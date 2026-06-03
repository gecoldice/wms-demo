/**
 * InventoryService - unique writer for inventory tables.
 */
export interface InventoryDimensionDto {
  ownerId: string;
  locationId: string;
  skuId: string;
  ownerMaterialNo: string;
  batchNo?: string;
  goodsStatusCode: string;
  customerOrderNo?: string;
  cartonNo?: string;
  palletBarcode?: string;
  pidNo?: string;
  bondedType?: string;
  purchaseOrderNo?: string;
  factoryCode?: string;
  accountingNo?: string;
  nameCn?: string;
  nameEn?: string;
  inboundDate?: string | Date;
  expiryDate?: string | Date;
  cargoCategory?: string;
  dgClass?: string;
  sbu?: string;
  ub?: string;
  palletSlipNo?: string;
  controlType?: string;
  customsDeclarationNo?: string;
  unNo?: string;
  ownerBizType?: string;
  ownerCargoType?: string;
  [key: string]: unknown;
}

export interface InventoryChangeContext {
  ownerId: string;
  refType: string;
  refId: string;
  refLineId?: string;
  operatorId?: string;
  idempotencyKey?: string;
  remark?: string;
}

export abstract class InventoryService {
  abstract increase(
    dimension: InventoryDimensionDto,
    qty: number,
    ctx: InventoryChangeContext,
  ): Promise<{ inventoryId: string; transactionId: string }>;

  abstract decrease(
    inventoryId: string,
    qty: number,
    ctx: InventoryChangeContext,
  ): Promise<{ transactionId: string }>;

  abstract transfer(
    fromInventoryId: string,
    toDimension: Partial<InventoryDimensionDto> & { locationId: string },
    qty: number,
    ctx: InventoryChangeContext,
  ): Promise<{ fromTransactionId: string; toTransactionId: string }>;

  abstract adjust(
    inventoryId: string,
    qtyDelta: number,
    ctx: InventoryChangeContext & { reasonCode: string },
  ): Promise<{ transactionId: string }>;
}

export const INVENTORY_SERVICE = Symbol('INVENTORY_SERVICE');