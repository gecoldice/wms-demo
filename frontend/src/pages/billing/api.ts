const BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { ...(options?.headers as Record<string, string>) };
  if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`${res.status} ${path}: ${err}`);
  }
  return res.json();
}

export interface FeeCatalogItem {
  id: string;
  code: string;
  name: string;
  category: string;
  billingUnit: string;
  serviceItem?: string;
  defaultCost?: number;
  defaultQuote?: number;
  isChemicalOnly: boolean;
}

export interface ServiceCostPrice {
  id: string;
  code: string;
  feeCode?: string;
  feeName: string;
  category: string;
  billingUnit: string;
  serviceItem?: string;
  cargoClass: string;
  unitPrice: number;
  priceMin?: number;
  priceMax?: number;
  tempCoeff: number;
  effectiveFrom?: string;
  effectiveTo?: string;
  remark?: string;
  isActive: boolean;
}

export interface CustomerServiceQuote {
  id: string;
  code: string;
  customerId: string;
  feeCode?: string;
  feeName: string;
  category: string;
  billingUnit: string;
  serviceItem?: string;
  cargoClass: string;
  unitPrice: number;
  tempCoeff: number;
  effectiveFrom?: string;
  effectiveTo?: string;
  remark?: string;
  isActive: boolean;
}

export interface BillingStatementOrder {
  id: string;
  orderType: string;
  orderId: string;
  orderNo: string;
  orderStatus?: string;
  cargoClass?: string;
  tempZone?: string;
  elements?: Record<string, unknown>;
}

export interface BillingStatementLine {
  id: string;
  feeName: string;
  category?: string;
  billingUnit: string;
  cargoClass?: string;
  quantity: number;
  unitPrice: number;
  costUnitPrice?: number;
  tempCoeff: number;
  amount: number;
  costAmount?: number;
  formula?: string;
  elements?: Record<string, unknown>;
}

export interface BillingStatement {
  id: string;
  statementNo: string;
  ownerId: string;
  customerId?: string;
  status: string;
  periodStart?: string;
  periodEnd?: string;
  billingMode?: string;
  totalAmount: number;
  totalCost: number;
  orderCount: number;
  calculatedAt?: string;
  confirmedAt?: string;
  remark?: string;
  orders?: BillingStatementOrder[];
  lines?: BillingStatementLine[];
}

export interface BillableOrder {
  orderType: string;
  orderId: string;
  orderNo: string;
  status: string;
  customerId?: string;
  customerName?: string;
  ownerId: string;
  createdAt: string;
}

export const billingApi = {
  initFoundation: () => request<{ data: unknown }>('/billing/init', { method: 'POST' }),

  listFeeCatalog: () => request<{ data: FeeCatalogItem[] }>('/billing/fee-catalog'),

  listCostPrices: (params?: { keyword?: string; category?: string; cargoClass?: string }) => {
    const q = new URLSearchParams();
    if (params?.keyword) q.set('keyword', params.keyword);
    if (params?.category) q.set('category', params.category);
    if (params?.cargoClass) q.set('cargoClass', params.cargoClass);
    const qs = q.toString();
    return request<{ data: ServiceCostPrice[] }>(`/billing/cost-prices${qs ? `?${qs}` : ''}`);
  },
  createCostPrice: (body: Partial<ServiceCostPrice>) =>
    request<{ data: ServiceCostPrice }>('/billing/cost-prices', { method: 'POST', body: JSON.stringify(body) }),
  updateCostPrice: (id: string, body: Partial<ServiceCostPrice>) =>
    request<{ data: ServiceCostPrice }>(`/billing/cost-prices/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteCostPrice: (id: string) =>
    request<{ data: { ok: boolean } }>(`/billing/cost-prices/${id}`, { method: 'DELETE' }),

  listCustomerQuotes: (customerId: string, keyword?: string) => {
    const q = keyword ? `?keyword=${encodeURIComponent(keyword)}` : '';
    return request<{ data: CustomerServiceQuote[] }>(`/billing/customers/${customerId}/quotes${q}`);
  },
  createCustomerQuote: (customerId: string, body: Partial<CustomerServiceQuote>) =>
    request<{ data: CustomerServiceQuote }>(`/billing/customers/${customerId}/quotes`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateCustomerQuote: (customerId: string, id: string, body: Partial<CustomerServiceQuote>) =>
    request<{ data: CustomerServiceQuote }>(`/billing/customers/${customerId}/quotes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteCustomerQuote: (customerId: string, id: string) =>
    request<{ data: { ok: boolean } }>(`/billing/customers/${customerId}/quotes/${id}`, { method: 'DELETE' }),
  copyQuotesFromCost: (customerId: string) =>
    request<{ data: CustomerServiceQuote[] }>(`/billing/customers/${customerId}/quotes/copy-from-cost`, {
      method: 'POST',
    }),

  listStatements: (params?: { ownerId?: string; customerId?: string; status?: string; keyword?: string }) => {
    const q = new URLSearchParams();
    if (params?.ownerId) q.set('ownerId', params.ownerId);
    if (params?.customerId) q.set('customerId', params.customerId);
    if (params?.status) q.set('status', params.status);
    if (params?.keyword) q.set('keyword', params.keyword);
    const qs = q.toString();
    return request<{ data: BillingStatement[] }>(`/billing/statements${qs ? `?${qs}` : ''}`);
  },
  getStatement: (id: string) => request<{ data: BillingStatement }>(`/billing/statements/${id}`),
  createStatement: (body: {
    ownerId: string;
    customerId?: string;
    periodStart?: string;
    periodEnd?: string;
    billingMode?: string;
    remark?: string;
  }) => request<{ data: BillingStatement }>('/billing/statements', { method: 'POST', body: JSON.stringify(body) }),
  bindOrders: (id: string, orders: Array<{ orderType: string; orderId: string }>) =>
    request<{ data: BillingStatementOrder[] }>(`/billing/statements/${id}/bind-orders`, {
      method: 'POST',
      body: JSON.stringify({ orders }),
    }),
  unbindOrder: (statementId: string, bindingId: string) =>
    request<{ data: { ok: boolean } }>(`/billing/statements/${statementId}/orders/${bindingId}`, { method: 'DELETE' }),
  calculate: (id: string) =>
    request<{
      data: BillingStatement;
      meta: { lineCount: number; storageSnapshot?: Record<string, unknown> };
    }>(`/billing/statements/${id}/calculate`, {
      method: 'POST',
    }),
  previewStorage: (id: string) =>
    request<{
      data: {
        snapshot: Record<string, unknown>;
        lines: BillingStatementLine[];
        totalAmount: number;
      };
    }>(`/billing/statements/${id}/storage-preview`),
  confirm: (id: string) =>
    request<{ data: BillingStatement }>(`/billing/statements/${id}/confirm`, { method: 'POST' }),

  listBillableOrders: (params?: {
    ownerId?: string;
    customerId?: string;
    orderType?: string;
    keyword?: string;
  }) => {
    const q = new URLSearchParams();
    if (params?.ownerId) q.set('ownerId', params.ownerId);
    if (params?.customerId) q.set('customerId', params.customerId);
    if (params?.orderType) q.set('orderType', params.orderType);
    if (params?.keyword) q.set('keyword', params.keyword);
    const qs = q.toString();
    return request<{ data: BillableOrder[] }>(`/billing/billable-orders${qs ? `?${qs}` : ''}`);
  },
};
