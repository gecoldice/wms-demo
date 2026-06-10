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

export interface InboundAsn {
  id: string;
  ownerId: string;
  asnNo: string;
  purchaseOrderNo?: string;
  factoryCode?: string;
  status: string;
  expectedArrivalDate?: string;
}

export interface InboundOrderLine {
  id: string;
  skuId: string;
  ownerMaterialNo: string;
  batchNo?: string;
  expectedQty: string;
  receivedQty: string;
  productionDate?: string;
  expiryDate?: string;
  serialNumbers?: string[];
}

export interface InboundOrder {
  id: string;
  ownerId: string;
  orderNo: string;
  asnId?: string;
  warehouseId: string;
  customerId?: string;
  purchaseOrderNo?: string;
  customerOrderNo?: string;
  deliveryNoteNo?: string;
  driverPhone?: string;
  driverName?: string;
  licensePlate?: string;
  expectedArrivalDate?: string;
  notifySentAt?: string;
  status: string;
  asn?: { asnNo: string };
  customer?: { id: string; code: string; name: string };
  owner?: { code: string; name: string; defaultGoodsStatus?: string };
  lines: InboundOrderLine[];
  receiveLines?: ReceiveLine[];
  putawayTasks?: PutawayTask[];
  iqcInspections?: IqcInspection[];
}

export interface IqcInspection {
  id: string;
  lineId: string;
  skuId: string;
  requiredQty: string;
  sampleQty?: string;
  result?: string;
  status: string;
  sku?: { materialNo: string; nameCn: string };
  line?: { ownerMaterialNo: string; expectedQty: string };
}

export interface WmsException {
  id: string;
  refType: string;
  refId: string;
  refNo?: string;
  exceptionType: string;
  exceptionQty?: string;
  description?: string;
  handleStatus: string;
  handleResult?: string;
  occurredAt: string;
}

export interface ReceiveLine {
  id: string;
  lineId: string;
  locationId: string;
  qty: string;
  goodsStatusCode: string;
  palletBarcode?: string;
  cartonNo?: string;
}

export interface PutawayTask {
  id: string;
  inboundOrderId: string;
  receiveLineId: string;
  fromLocationId: string;
  toLocationId: string;
  qty: string;
  status: string;
  inboundOrder?: { orderNo: string; ownerId: string; status: string };
  receiveLine?: {
    goodsStatusCode: string;
    line?: { ownerMaterialNo: string; batchNo?: string };
  };
}

export interface InboundOrderLineInput {
  skuId: string;
  ownerMaterialNo: string;
  batchNo?: string;
  expectedQty: number;
  requiresQc?: boolean;
  productionDate?: string;
  expiryDate?: string;
  serialNumbers?: string[];
}

export interface CreateInboundOrderBody {
  ownerId: string;
  asnId?: string;
  warehouseId: string;
  customerId?: string;
  purchaseOrderNo?: string;
  customerOrderNo?: string;
  deliveryNoteNo?: string;
  supplierId?: string;
  driverPhone?: string;
  driverName?: string;
  licensePlate?: string;
  expectedArrivalDate?: string;
  lines: InboundOrderLineInput[];
}

export type UpdateInboundOrderBody = Omit<CreateInboundOrderBody, 'ownerId'>;

export const inboundApi = {
  listAsn: (ownerId?: string) =>
    request<{ data: InboundAsn[] }>(
      `/inbound-asn${ownerId ? `?ownerId=${ownerId}` : ''}`,
    ),

  createAsn: (body: {
    ownerId: string;
    asnNo: string;
    purchaseOrderNo?: string;
    factoryCode?: string;
    expectedArrivalDate?: string;
  }) =>
    request<{ data: InboundAsn }>('/inbound-asn', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  listOrders: (ownerId?: string, status?: string) =>
    request<{ data: InboundOrder[] }>(
      `/inbound-orders${toQuery({ ownerId, status })}`,
    ),

  getOrder: (id: string) =>
    request<{ data: InboundOrder }>(`/inbound-orders/${id}`),

  createOrder: (body: CreateInboundOrderBody) =>
    request<{ data: InboundOrder }>('/inbound-orders', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateOrder: (id: string, body: UpdateInboundOrderBody) =>
    request<{ data: InboundOrder }>(`/inbound-orders/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  deleteOrder: (id: string) =>
    request<{ data: { id: string; deleted: boolean } }>(`/inbound-orders/${id}`, {
      method: 'DELETE',
    }),

  submit: (id: string) =>
    request<{ data: InboundOrder }>(`/inbound-orders/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  publish: (id: string, skipNotify?: boolean) =>
    request<{ data: InboundOrder; notification?: unknown }>(
      `/inbound-orders/${id}/publish`,
      {
        method: 'POST',
        body: JSON.stringify({ skipNotify }),
      },
    ),

  cancel: (id: string) =>
    request<{ data: InboundOrder }>(`/inbound-orders/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  revertToDraft: (id: string) =>
    request<{ data: InboundOrder }>(`/inbound-orders/${id}/revert-draft`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  startReceive: (id: string) =>
    request<{ data: InboundOrder }>(`/inbound-orders/${id}/start-receive`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  receive: (
    id: string,
    lines: Array<{
      lineId: string;
      locationId: string;
      qty: number;
      idempotencyKey: string;
      goodsStatusCode?: string;
      palletBarcode?: string;
      cartonNo?: string;
    }>,
  ) =>
    request<{ data: { results: unknown[]; order: InboundOrder } }>(
      `/inbound-orders/${id}/receive`,
      { method: 'POST', body: JSON.stringify({ lines }) },
    ),

  createPutawayTasks: (
    orderId: string,
    tasks: Array<{
      receiveLineId: string;
      toLocationId: string;
      qty: number;
      goodsStatusCode?: string;
    }>,
  ) =>
    request<{ data: PutawayTask[] }>(
      `/inbound-orders/${orderId}/putaway-tasks`,
      { method: 'POST', body: JSON.stringify({ tasks }) },
    ),

  listPutawayTasks: (params?: { status?: string; inboundOrderId?: string }) =>
    request<{ data: PutawayTask[] }>(`/putaway-tasks${toQuery(params ?? {})}`),

  confirmPutaway: (
    taskId: string,
    body?: { goodsStatusCode?: string; idempotencyKey?: string },
  ) =>
    request<{ data: unknown }>(`/putaway-tasks/${taskId}/confirm`, {
      method: 'POST',
      body: JSON.stringify(body ?? {}),
    }),

  query: (params: {
    ownerId: string;
    status?: string;
    orderNo?: string;
    page?: number;
    pageSize?: number;
  }) =>
    request<{ data: InboundOrder[]; total: number }>(
      `/inbound-orders/query${toQuery(params)}`,
    ),

  listExceptions: (ownerId?: string, handleStatus?: string) =>
    request<{ data: WmsException[] }>(
      `/inbound-exceptions${toQuery({ ownerId, handleStatus })}`,
    ),

  handleException: (
    id: string,
    body: { handleResult: string; handleNote?: string },
  ) =>
    request<{ data: WmsException }>(`/inbound-exceptions/${id}/handle`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  listIqc: (orderId: string) =>
    request<{ data: IqcInspection[] }>(`/inbound-orders/${orderId}/iqc`),

  submitIqc: (
    orderId: string,
    body: { lineId: string; result: string; sampleQty?: number; remark?: string },
  ) =>
    request<{ data: IqcInspection }>(`/inbound-orders/${orderId}/iqc`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  printPalletLabel: (
    orderId: string,
    body: { lineId: string; qty: number },
  ) =>
    request<{ data: { barcode: string; qty: string } }>(
      `/inbound-orders/${orderId}/pallet-labels`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  scanReceive: (
    orderId: string,
    body: {
      barcode: string;
      locationId: string;
      qty: number;
      idempotencyKey: string;
      goodsStatusCode?: string;
      isPda?: boolean;
    },
  ) =>
    request<{
      data: { results: unknown[]; order: InboundOrder };
      packConversion?: {
        inputQty: number;
        unitCode: string;
        eaRatio: number;
        eaQty: number;
      };
    }>(`/inbound-orders/${orderId}/scan-receive`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  resolveScanBarcode: (orderId: string, barcode: string) =>
    request<{
      data: {
        lineId: string;
        ownerMaterialNo?: string;
        matchType: 'SKU' | 'PACK_LEVEL' | 'PALLET_LABEL';
        unitCode: string;
        eaRatio: number;
        qtyUnitLabel: string;
      };
    }>(
      `/inbound-orders/${orderId}/resolve-barcode?barcode=${encodeURIComponent(barcode)}`,
    ),
};
