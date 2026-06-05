const BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { ...(options?.headers as Record<string, string>) };
  if (!headers['Content-Type'] && options?.body) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`${res.status} ${path}: ${err}`);
  }
  return res.json();
}

export const procurementApi = {
  seedCategories: () =>
    request<{ data: { seeded: number } }>('/material-categories/seed', { method: 'POST' }),

  listCategories: (tree = true) =>
    request<{ data: MaterialCategory[] }>(`/material-categories?tree=${tree ? '1' : '0'}`),

  createCategory: (body: Partial<MaterialCategory>) =>
    request<{ data: MaterialCategory }>('/material-categories', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateCategory: (id: string, body: Partial<MaterialCategory>) =>
    request<{ data: MaterialCategory }>(`/material-categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  deleteCategory: (id: string) =>
    request<{ data: MaterialCategory }>(`/material-categories/${id}`, { method: 'DELETE' }),

  listMaterials: (params?: { keyword?: string; categoryId?: string; stockPolicy?: string }) => {
    const q = new URLSearchParams();
    if (params?.keyword) q.set('keyword', params.keyword);
    if (params?.categoryId) q.set('categoryId', params.categoryId);
    if (params?.stockPolicy) q.set('stockPolicy', params.stockPolicy);
    const qs = q.toString();
    return request<{ data: ProcurementMaterial[] }>(`/materials${qs ? `?${qs}` : ''}`);
  },

  getMaterial: (id: string) =>
    request<{ data: ProcurementMaterial }>(`/materials/${id}`),

  createMaterial: (body: Record<string, unknown>) =>
    request<{ data: ProcurementMaterial }>('/materials', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateMaterial: (id: string, body: Record<string, unknown>) =>
    request<{ data: ProcurementMaterial }>(`/materials/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  listLowStock: () => request<{ data: ProcurementMaterial[] }>('/materials/low-stock'),

  listInventory: (params?: { materialId?: string; warehouseId?: string }) => {
    const q = new URLSearchParams();
    if (params?.materialId) q.set('materialId', params.materialId);
    if (params?.warehouseId) q.set('warehouseId', params.warehouseId);
    const qs = q.toString();
    return request<{ data: MaterialInventory[] }>(`/material-inventory${qs ? `?${qs}` : ''}`);
  },

  listReceipts: () => request<{ data: MaterialReceipt[] }>('/material-receipts'),

  createReceipt: (body: Record<string, unknown>) =>
    request<{ data: MaterialReceipt }>('/material-receipts', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  receiveReceipt: (id: string) =>
    request<{ data: MaterialReceipt }>(`/material-receipts/${id}/receive`, { method: 'PUT' }),

  listOrderMaterialLines: (refType: string, refId: string) =>
    request<{ data: OrderMaterialLine[] }>(
      `/${refType === 'INBOUND_ORDER' ? 'inbound' : 'outbound'}-orders/${refId}/material-lines`,
    ),

  addOrderMaterialLine: (refType: string, refId: string, body: Record<string, unknown>) =>
    request<{ data: OrderMaterialLine }>(
      `/${refType === 'INBOUND_ORDER' ? 'inbound' : 'outbound'}-orders/${refId}/material-lines`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  deleteOrderMaterialLine: (id: string) =>
    request<{ data: OrderMaterialLine }>(`/order-material-lines/${id}`, { method: 'DELETE' }),

  checkStock: (lineIds: string[]) =>
    request<{ data: StockCheckResult[] }>('/order-material-lines/check-stock', {
      method: 'POST',
      body: JSON.stringify({ lineIds }),
    }),

  submitApproval: (refType: string, refId: string, lineIds: string[]) =>
    request<{ data: MaterialApproval }>('/order-material-lines/submit-approval', {
      method: 'POST',
      body: JSON.stringify({ refType, refId, lineIds }),
    }),

  approveLine: (id: string, comment?: string) =>
    request<{ data: OrderMaterialLine }>(`/order-material-lines/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ comment }),
    }),

  rejectLine: (id: string, comment?: string) =>
    request<{ data: OrderMaterialLine }>(`/order-material-lines/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ comment }),
    }),

  fulfillLines: (lineIds: string[]) =>
    request<{ data: OrderMaterialLine[] }>('/order-material-lines/fulfill', {
      method: 'POST',
      body: JSON.stringify({ lineIds }),
    }),

  listPendingApprovals: () =>
    request<{ data: MaterialApproval[] }>('/material-approvals/pending'),

  listPurchaseRequests: (status?: string) => {
    const qs = status ? `?status=${status}` : '';
    return request<{ data: MaterialPurchaseRequest[] }>(`/material-purchase-requests${qs}`);
  },

  createPurchaseRequest: (body: Record<string, unknown>) =>
    request<{ data: MaterialPurchaseRequest }>('/material-purchase-requests', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  sendPurchaseRequestEmail: (id: string) =>
    request<{ data: MaterialPurchaseRequest }>(`/material-purchase-requests/${id}/send-email`, {
      method: 'POST',
    }),
};

export interface MaterialCategory {
  id: string;
  code: string;
  name: string;
  parentId?: string | null;
  level: number;
  sortOrder: number;
  isActive: boolean;
  children?: MaterialCategory[];
}

export interface ProcurementMaterial {
  id: string;
  code: string;
  name: string;
  categoryId?: string;
  spec?: string;
  unit: string;
  stockPolicy: string;
  safetyStockQty?: number;
  maxStockQty?: number;
  defaultSupplierId?: string;
  unitPrice?: number;
  warehouseId?: string;
  locationId?: string;
  remark?: string;
  isActive: boolean;
  qtyOnHand?: number;
  qtyReserved?: number;
  qtyAvailable?: number;
  stockStatus?: string;
  category?: MaterialCategory;
  defaultSupplier?: { id: string; code: string; name: string };
  inventories?: MaterialInventory[];
}

export interface MaterialInventory {
  id: string;
  materialId: string;
  warehouseId: string;
  locationId?: string;
  qtyOnHand: number;
  qtyReserved: number;
  qtyAvailable?: number;
  material?: ProcurementMaterial;
  warehouse?: { id: string; name: string };
  location?: { id: string; code: string };
}

export interface MaterialReceiptLine {
  id: string;
  materialId: string;
  expectedQty: number;
  receivedQty: number;
  unitPrice?: number;
  batchNo?: string;
  material?: ProcurementMaterial;
}

export interface MaterialReceipt {
  id: string;
  receiptNo: string;
  supplierId: string;
  warehouseId: string;
  status: string;
  receivedAt?: string;
  remark?: string;
  supplier?: { id: string; code: string; name: string };
  warehouse?: { id: string; name: string };
  lines?: MaterialReceiptLine[];
}

export interface OrderMaterialLine {
  id: string;
  refType: string;
  refId: string;
  materialId: string;
  requestedQty: number;
  fulfilledQty: number;
  unit: string;
  status: string;
  shortageQty?: number;
  materialRequestId?: string;
  approvalId?: string;
  remark?: string;
  material?: ProcurementMaterial;
  materialRequest?: MaterialPurchaseRequest;
}

export interface MaterialApproval {
  id: string;
  batchNo: string;
  refType: string;
  refId: string;
  status: string;
  appliedAt: string;
  approvedAt?: string;
  comment?: string;
  lines?: OrderMaterialLine[];
}

export interface MaterialPurchaseRequest {
  id: string;
  requestNo: string;
  materialId: string;
  supplierId: string;
  shortageQty: number;
  refType?: string;
  refId?: string;
  status: string;
  emailTo?: string;
  emailSubject?: string;
  emailedAt?: string;
  expectedDeliveryDate?: string;
  material?: ProcurementMaterial;
  supplier?: { id: string; code: string; name: string; contactInfo?: { email?: string } };
}

export interface StockCheckResult {
  lineId: string;
  materialId: string;
  materialName: string;
  requestedQty: number;
  availableQty: number;
  shortageQty: number;
  canFulfill: boolean;
}

export interface SupplierProfile {
  id: string;
  code: string;
  name: string;
  shortName?: string;
  creditCode?: string;
  legalPerson?: string;
  regAddress?: string;
  businessAddress?: string;
  supplierType?: string;
  industry?: string;
  supplierStatus?: string;
  contactInfo?: {
    primaryContact?: string;
    phone?: string;
    email?: string;
    notifyPreference?: string;
  };
  procurementRules?: {
    requireAsn?: boolean;
    leadTimeDays?: number;
  };
  remark?: string;
  regCapital?: string;
  establishDate?: string;
  businessScope?: string;
  regStatus?: string;
  apiSource?: string;
  isActive?: boolean;
}
