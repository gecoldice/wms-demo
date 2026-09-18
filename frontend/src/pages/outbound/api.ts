import { message } from 'antd';
import { getToken } from '../../auth/api';
import { fetchWithRetry } from '../../http/retry-fetch';
import { PDA_MSG } from '../pda/pda-messages';

const BASE = '/api';

/** 出库 API 请求：Bearer、429 退避重试、GET 合并且供离线 flush 复用 */
export async function outboundRequest<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options?.headers as Record<string, string> | undefined),
  };
  if (!headers['Content-Type'] && !(options?.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const url = path.startsWith('/api') ? path : `${BASE}${path.startsWith('/') ? path : `/${path}`}`;
  return fetchWithRetry<T>(url, { ...options, headers }, {
    onRetry: () => {
      message.warning(PDA_MSG.RATE_LIMIT_RETRY);
    },
  });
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
  operatorId?: string;
  idempotencyKey?: string;
  workTaskId?: string;
  inventory?: {
    goodsStatusCode: string;
    cartonNo?: string;
    batchNo?: string;
    ownerMaterialNo?: string;
    location?: { code: string };
    sku?: {
      barcode?: string;
      nameCn?: string;
      companyMaterialNo?: string;
      materialNo?: string;
    };
  };
}

export interface VerifyRecord {
  id: string;
  pickTaskId: string;
  verifiedQty: string;
  verifiedAt: string;
  operatorId?: string;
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
  lockedBy?: string | null;
  lockedAt?: string | null;
  workTaskId?: string;
  workTasks?: Array<{ id: string }>;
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
    outboundRequest<{ data: OutboundOrder[] }>(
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
    outboundRequest<{ data: OutboundOrder[]; total: number; page: number; pageSize: number }>(
      `/outbound-orders/query${toQuery(params)}`,
    ),

  getOrder: (id: string) =>
    outboundRequest<{ data: OutboundOrder }>(`/outbound-orders/${id}`),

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
    outboundRequest<{ data: OutboundOrder }>('/outbound-orders', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  publish: (id: string, skipNotify?: boolean) =>
    outboundRequest<{ data: OutboundOrder; notification?: unknown }>(
      `/outbound-orders/${id}/publish`,
      {
        method: 'POST',
        body: JSON.stringify({ skipNotify }),
      },
    ),

  submit: (id: string) =>
    outboundRequest<{ data: OutboundOrder }>(`/outbound-orders/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  cancel: (id: string) =>
    outboundRequest<{ data: OutboundOrder }>(`/outbound-orders/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  allocate: (id: string) =>
    outboundRequest<{ data: OutboundOrder; shortage?: boolean; warning?: string }>(
      `/outbound-orders/${id}/allocate`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      },
    ),

  printPickList: (id: string) =>
    outboundRequest<{
      data: {
        orderNo: string;
        customerOrderNo?: string;
        customer?: string;
        printedAt: string;
        items: PickListItem[];
      };
    }>(`/outbound-orders/${id}/pick-list`),

  claim: (id: string, operatorId: string) =>
    outboundRequest<{ data: OutboundOrder }>(`/outbound-orders/${id}/claim`, {
      method: 'POST',
      body: JSON.stringify({ operatorId }),
    }),

  claimWorkTask: (workTaskId: string, operatorId: string) =>
    outboundRequest<unknown>(`/work-tasks/${workTaskId}/claim`, {
      method: 'POST',
      body: JSON.stringify({ operatorId }),
    }),

  pick: (
    id: string,
    tasks: Array<{
      pickTaskId: string;
      pickedQty?: number;
      idempotencyKey?: string;
      locationCode?: string;
      cartonNo?: string;
    }>,
    operatorId?: string,
  ) =>
    outboundRequest<{ data: OutboundOrder }>(`/outbound-orders/${id}/pick`, {
      method: 'POST',
      body: JSON.stringify({ tasks, operatorId }),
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
      operatorId?: string;
    },
  ) =>
    outboundRequest<{ data: OutboundOrder }>(`/outbound-orders/${id}/scan-pick`, {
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
    operatorId?: string,
  ) =>
    outboundRequest<{ data: OutboundOrder }>(`/outbound-orders/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ records, operatorId }),
    }),

  confirmShip: (id: string, operatorId?: string) =>
    outboundRequest<{ data: OutboundOrder }>(`/outbound-orders/${id}/confirm-ship`, {
      method: 'POST',
      body: JSON.stringify({ operatorId }),
    }),

  listExceptions: (ownerId?: string, handleStatus?: string) =>
    outboundRequest<{ data: WmsException[] }>(
      `/outbound-exceptions${toQuery({ ownerId, handleStatus })}`,
    ),

  handleException: (
    id: string,
    body: { handleResult: string; handleNote?: string },
  ) =>
    outboundRequest<{ data: WmsException }>(`/outbound-exceptions/${id}/handle`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};
