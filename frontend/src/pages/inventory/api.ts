const BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`${res.status} ${path}: ${err}`);
  }
  return res.json();
}

function toQuery(params: Record<string, string | number | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}

export interface InventoryRow {
  id: string;
  ownerId: string;
  ownerCode: string;
  ownerName: string;
  locationId: string;
  locationCode: string;
  skuId: string;
  materialNo: string;
  qty: string;
  totalQty?: string;
  lockedQty?: string;
  usableQty?: string;
  version: number;
  goodsStatusCode: string;
  goodsStatusName: string;
  allocatable: boolean;
  customerOrderNo?: string;
  ownerMaterialNo: string;
  batchNo?: string;
  nameCn?: string;
  nameEn?: string;
  inboundDate?: string;
  warehouseName?: string;
  zoneName?: string;
  cargoCategory?: string;
  dgClass?: string;
  sbu?: string;
  ub?: string;
  purchaseOrderNo?: string;
  factoryCode?: string;
  pidNo?: string;
  bondedType?: string;
  palletSlipNo?: string;
  palletBarcode?: string;
  cartonNo?: string;
  accountingNo?: string;
  expiryDate?: string;
  controlType?: string;
  customsDeclarationNo?: string;
  unNo?: string;
  ownerBizType?: string;
  ownerCargoType?: string;
  updatedAt: string;
}

export interface InventoryTransaction {
  id: string;
  ownerId: string;
  inventoryId?: string;
  txnType: string;
  qtyDelta: string;
  qtyBefore?: string;
  qtyAfter?: string;
  locationIdFrom?: string;
  locationIdTo?: string;
  refType?: string;
  refId?: string;
  goodsStatusBefore?: string;
  goodsStatusAfter?: string;
  remark?: string;
  createdAt: string;
}

export type InventoryQueryParams = {
  ownerId: string;
  page?: number;
  pageSize?: number;
  customerOrderNo?: string;
  ownerMaterialNo?: string;
  batchNo?: string;
  nameCn?: string;
  nameEn?: string;
  inboundDate?: string;
  warehouseName?: string;
  zoneName?: string;
  cargoCategory?: string;
  dgClass?: string;
  goodsStatus?: string;
  sbu?: string;
  ub?: string;
  purchaseOrderNo?: string;
  factoryCode?: string;
  locationCode?: string;
  pidNo?: string;
  bondedType?: string;
  palletSlipNo?: string;
  palletBarcode?: string;
  cartonNo?: string;
  accountingNo?: string;
  expiryDate?: string;
  controlType?: string;
  customsDeclarationNo?: string;
  unNo?: string;
  ownerBizType?: string;
  ownerCargoType?: string;
};

export interface WmsExceptionRow {
  id: string;
  ownerId: string;
  exceptionType: string;
  exceptionQty?: string;
  description?: string;
  handleStatus: string;
  refNo?: string;
  ownerMaterialNo?: string;
  occurredAt: string;
}

export const inventoryApi = {
  query: (params: InventoryQueryParams) =>
    request<{ data: InventoryRow[]; total: number; page: number; pageSize: number }>(
      `/inventory/query${toQuery(params as Record<string, string | number | undefined>)}`,
    ),

  transactions: (params: {
    ownerId: string;
    inventoryId?: string;
    txnType?: string;
    page?: number;
    pageSize?: number;
  }) =>
    request<{ data: InventoryTransaction[]; total: number }>(
      `/inventory/transactions${toQuery(params)}`,
    ),

  adjust: (body: {
    ownerId: string;
    inventoryId: string;
    qtyDelta: number;
    reasonCode: string;
    remark?: string;
    idempotencyKey?: string;
  }) =>
    request<{ transactionId: string }>('/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  exceptions: (params: {
    ownerId?: string;
    handleStatus?: string;
    exceptionType?: string;
  }) =>
    request<{ data: WmsExceptionRow[] }>(
      `/inventory/exceptions${toQuery(params)}`,
    ),

  freeze: (body: {
    ownerId: string;
    inventoryId: string;
    remark?: string;
    idempotencyKey?: string;
  }) =>
    request<{ transactionId: string }>('/inventory/freeze', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  unfreeze: (body: {
    ownerId: string;
    inventoryId: string;
    remark?: string;
    idempotencyKey?: string;
  }) =>
    request<{ transactionId: string }>('/inventory/unfreeze', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  listTitleTransfers: (ownerId?: string) =>
    request<{ data: TitleTransferRecord[] }>(
      `/inventory/title-transfers${ownerId ? `?ownerId=${encodeURIComponent(ownerId)}` : ''}`,
    ),

  transferTitle: (body: {
    inventoryId: string;
    fromOwnerId: string;
    toOwnerId: string;
    customerId?: string;
    qty: number;
    remark?: string;
  }) =>
    request<{ data: TitleTransferRecord }>('/inventory/title-transfer', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

export interface TitleTransferRecord {
  id: string;
  transferNo: string;
  inventoryId: string;
  fromOwnerId: string;
  toOwnerId: string;
  customerId?: string;
  qty: string;
  batchNo?: string;
  remark?: string;
  createdAt: string;
  fromOwner?: { id: string; code: string; name: string };
  toOwner?: { id: string; code: string; name: string };
  customer?: { id: string; code: string; name: string };
}
