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

export interface OutboundOrderLine {
  id: string;
  skuId: string;
  ownerMaterialNo: string;
  batchNo?: string;
  orderedQty: string;
  allocatedQty: string;
  pickedQty: string;
  verifiedQty: string;
}

export interface PickTask {
  id: string;
  outboundOrderId: string;
  lineId: string;
  inventoryId: string;
  locationId: string;
  qty: string;
  status: string;
  pickedAt?: string;
  idempotencyKey?: string;
  inventory?: {
    goodsStatusCode: string;
    cartonNo?: string;
    batchNo?: string;
    location?: { code: string };
    sku?: { barcode?: string; nameCn?: string };
  };
}

export interface VerifyRecord {
  id: string;
  pickTaskId: string;
  verifiedQty: string;
  verifiedAt: string;
}

export interface OutboundOrder {
  id: string;
  ownerId: string;
  orderNo: string;
  warehouseId: string;
  customerId?: string;
  customerOrderNo?: string;
  driverPhone?: string;
  driverName?: string;
  status: string;
  owner?: { code: string; name: string };
  customer?: { code: string; name: string };
  lines: OutboundOrderLine[];
  pickTasks?: PickTask[];
  verifyRecords?: VerifyRecord[];
}

export interface WmsException {
  id: string;
  refNo?: string;
  exceptionType: string;
  exceptionQty?: string;
  description?: string;
  handleStatus: string;
  ownerMaterialNo?: string;
}

export interface PickListItem {
  pickTaskId: string;
  ownerMaterialNo?: string;
  batchNo?: string;
  locationCode: string;
  qty: number;
  skuName?: string;
}

export const outboundApi = {
  listOrders: (ownerId?: string, status?: string) =>
    request<{ data: OutboundOrder[] }>(
      `/outbound-orders${toQuery({ ownerId, status })}`,
    ),

  query: (params: {
    ownerId?: string;
    status?: string;
    orderNo?: string;
    customerOrderNo?: string;
    ownerMaterialNo?: string;
    batchNo?: string;
    page?: number;
    pageSize?: number;
  }) =>
    request<{ data: OutboundOrder[]; total: number; page: number; pageSize: number }>(
      `/outbound-orders/query${toQuery(params)}`,
    ),

  getOrder: (id: string) =>
    request<{ data: OutboundOrder }>(`/outbound-orders/${id}`),

  createOrder: (body: {
    ownerId: string;
    warehouseId: string;
    customerId?: string;
    customerOrderNo?: string;
    driverPhone?: string;
    driverName?: string;
    lines: Array<{
      skuId: string;
      ownerMaterialNo: string;
      batchNo?: string;
      orderedQty: number;
    }>;
  }) =>
    request<{ data: OutboundOrder }>('/outbound-orders', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  publish: (id: string, skipNotify?: boolean) =>
    request<{ data: OutboundOrder; notification?: unknown }>(
      `/outbound-orders/${id}/publish`,
      {
        method: 'POST',
        body: JSON.stringify({ skipNotify }),
      },
    ),

  submit: (id: string) =>
    request<{ data: OutboundOrder }>(`/outbound-orders/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  cancel: (id: string) =>
    request<{ data: OutboundOrder }>(`/outbound-orders/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  allocate: (id: string) =>
    request<{ data: OutboundOrder; shortage?: boolean; warning?: string }>(
      `/outbound-orders/${id}/allocate`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      },
    ),

  printPickList: (id: string) =>
    request<{
      data: {
        orderNo: string;
        customerOrderNo?: string;
        customer?: string;
        printedAt: string;
        items: PickListItem[];
      };
    }>(`/outbound-orders/${id}/pick-list`),

  pick: (
    id: string,
    tasks: Array<{
      pickTaskId: string;
      pickedQty?: number;
      idempotencyKey?: string;
      locationCode?: string;
      cartonNo?: string;
    }>,
  ) =>
    request<{ data: OutboundOrder }>(`/outbound-orders/${id}/pick`, {
      method: 'POST',
      body: JSON.stringify({ tasks }),
    }),

  scanPick: (
    id: string,
    body: {
      pickTaskId: string;
      locationCode: string;
      skuBarcode: string;
      batchNo?: string;
      pickedQty?: number;
      idempotencyKey: string;
    },
  ) =>
    request<{ data: OutboundOrder }>(`/outbound-orders/${id}/scan-pick`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  verify: (
    id: string,
    records: Array<{
      pickTaskId: string;
      verifiedQty: number;
      idempotencyKey?: string;
    }>,
  ) =>
    request<{ data: OutboundOrder }>(`/outbound-orders/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ records }),
    }),

  confirmShip: (id: string) =>
    request<{ data: OutboundOrder }>(`/outbound-orders/${id}/confirm-ship`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  listExceptions: (ownerId?: string, handleStatus?: string) =>
    request<{ data: WmsException[] }>(
      `/outbound-exceptions${toQuery({ ownerId, handleStatus })}`,
    ),

  handleException: (
    id: string,
    body: { handleResult: string; handleNote?: string },
  ) =>
    request<{ data: WmsException }>(`/outbound-exceptions/${id}/handle`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};
