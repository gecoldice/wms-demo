const BASE = '/api';

async function request<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const headers: Record<string, string> = { ...(options?.headers as Record<string, string>) };
  const isFormData = options?.body instanceof FormData;
  if (!isFormData && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers,
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`${res.status} ${path}: ${err}`);
  }
  return res.json();
}

export const masterApi = {
  // Org tree
  getOrgTree: (params?: { regionId?: string; warehouseId?: string }) => {
    const q = new URLSearchParams();
    if (params?.regionId) q.set('regionId', params.regionId);
    if (params?.warehouseId) q.set('warehouseId', params.warehouseId);
    const qs = q.toString();
    return request<{ data: OrgTreeRegion[] }>(`/org/tree${qs ? `?${qs}` : ''}`);
  },

  // Regions
  listRegions: () => request<{ data: Region[] }>('/regions'),
  createRegion: (body: { code: string; name: string }) =>
    request<{ data: Region }>('/regions', { method: 'POST', body: JSON.stringify(body) }),
  updateRegion: (id: string, body: { name?: string }) =>
    request<{ data: Region }>(`/regions/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteRegion: (id: string) =>
    request<{ data: Region }>(`/regions/${id}`, { method: 'DELETE' }),

  // Warehouses
  listWarehouses: (regionId?: string) =>
    request<{ data: Warehouse[] }>(`/warehouses${regionId ? `?regionId=${regionId}` : ''}`),
  createWarehouse: (body: { regionId: string; code: string; name: string }) =>
    request<{ data: Warehouse }>('/warehouses', { method: 'POST', body: JSON.stringify(body) }),
  updateWarehouse: (id: string, body: { name?: string }) =>
    request<{ data: Warehouse }>(`/warehouses/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteWarehouse: (id: string) =>
    request<{ data: Warehouse }>(`/warehouses/${id}`, { method: 'DELETE' }),

  // Compartments
  listCompartments: (warehouseId?: string) =>
    request<{ data: Compartment[] }>(`/compartments${warehouseId ? `?warehouseId=${warehouseId}` : ''}`),
  createCompartment: (body: Record<string, unknown>) =>
    request<{ data: Compartment }>('/compartments', { method: 'POST', body: JSON.stringify(body) }),
  updateCompartment: (id: string, body: Record<string, unknown>) =>
    request<{ data: Compartment }>(`/compartments/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteCompartment: (id: string) =>
    request<{ data: Compartment }>(`/compartments/${id}`, { method: 'DELETE' }),

  // Zones
  listZones: (compartmentId?: string) =>
    request<{ data: Zone[] }>(`/zones${compartmentId ? `?compartmentId=${compartmentId}` : ''}`),
  createZone: (body: { compartmentId: string; zoneType: string; code?: string; name?: string }) =>
    request<{ data: Zone }>('/zones', { method: 'POST', body: JSON.stringify(body) }),
  updateZone: (id: string, body: { name?: string; zoneType?: string }) =>
    request<{ data: Zone }>(`/zones/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteZone: (id: string) =>
    request<{ data: Zone }>(`/zones/${id}`, { method: 'DELETE' }),

  // Locations
  listLocations: (params?: { zoneId?: string; compartmentId?: string }) => {
    const q = new URLSearchParams();
    if (params?.zoneId) q.set('zoneId', params.zoneId);
    if (params?.compartmentId) q.set('compartmentId', params.compartmentId);
    const qs = q.toString();
    return request<{ data: Location[] }>(`/locations${qs ? `?${qs}` : ''}`);
  },
  createLocation: (body: Record<string, unknown>) =>
    request<{ data: Location }>('/locations', { method: 'POST', body: JSON.stringify(body) }),
  updateLocation: (id: string, body: Record<string, unknown>) =>
    request<{ data: Location }>(`/locations/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteLocation: (id: string) =>
    request<{ data: Location }>(`/locations/${id}`, { method: 'DELETE' }),

  bulkCreateLocations: (body: { zoneId: string; compartmentId: string; codes: string[] }) =>
    request<{ data: { created: number; data: Location[] } }>('/locations/bulk', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  listOccupiedLocationIds: () =>
    request<{ data: string[] }>('/locations/occupied-ids'),

  // Dock berths (泊位)
  listDockBerths: (warehouseId?: string) =>
    request<{ data: DockBerth[] }>(
      `/appointments/dock-berths${warehouseId ? `?warehouseId=${warehouseId}` : ''}`,
    ),
  createDockBerth: (body: { warehouseId: string; code: string; name: string; capacity?: number }) =>
    request<{ data: DockBerth }>('/appointments/dock-berths', {
      method: 'POST',
      body: JSON.stringify({ capacity: 1, ...body }),
    }),

  // Partners
  listOwners: () => request<{ data: Owner[] }>('/owners'),
  createOwner: (body: { code: string; name: string; defaultGoodsStatus?: string }) =>
    request<{ data: Owner }>('/owners', { method: 'POST', body: JSON.stringify(body) }),
  listSuppliers: (ownerId?: string) =>
    request<{ data: Supplier[] }>(`/suppliers${ownerId ? `?ownerId=${ownerId}` : ''}`),

  listSupplierProfiles: (params?: { keyword?: string }) => {
    const q = new URLSearchParams();
    if (params?.keyword) q.set('keyword', params.keyword);
    const qs = q.toString();
    return request<{ data: import('../procurement/api').SupplierProfile[] }>(
      `/suppliers${qs ? `?${qs}` : ''}`,
    );
  },
  getSupplierProfile: (id: string) =>
    request<{ data: import('../procurement/api').SupplierProfile }>(`/suppliers/${id}`),
  createSupplierProfile: (body: Record<string, unknown>) =>
    request<{ data: import('../procurement/api').SupplierProfile }>('/suppliers', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateSupplierProfile: (id: string, body: Record<string, unknown>) =>
    request<{ data: import('../procurement/api').SupplierProfile }>(`/suppliers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  lookupSupplierCompany: (name: string) =>
    request<{ data: CompanyLookupResult }>(
      `/suppliers/company-lookup?name=${encodeURIComponent(name)}`,
    ),

  createSupplier: (body: { ownerId: string; code: string; name: string }) =>
    request<{ data: Supplier }>('/suppliers', { method: 'POST', body: JSON.stringify(body) }),
  listCustomers: (ownerId?: string) =>
    request<{ data: Customer[] }>(`/customers${ownerId ? `?ownerId=${ownerId}` : ''}`),

  listCustomerProfiles: (params?: { keyword?: string }) => {
    const q = new URLSearchParams();
    if (params?.keyword) q.set('keyword', params.keyword);
    const qs = q.toString();
    return request<{ data: CustomerProfile[] }>(`/customers${qs ? `?${qs}` : ''}`);
  },
  getCustomerProfile: (id: string) =>
    request<{ data: CustomerProfile }>(`/customers/${id}`),
  createCustomerProfile: (body: Record<string, unknown>) =>
    request<{ data: CustomerProfile }>('/customers', { method: 'POST', body: JSON.stringify(body) }),
  updateCustomerProfile: (id: string, body: Record<string, unknown>) =>
    request<{ data: CustomerProfile }>(`/customers/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  lookupCompany: (name: string) =>
    request<{ data: CompanyLookupResult }>(`/customers/company-lookup?name=${encodeURIComponent(name)}`),

  // SKU
  listSkus: (params?: SkuQueryParams) => {
    const q = new URLSearchParams();
    if (params?.ownerId) q.set('ownerId', params.ownerId);
    if (params?.materialNo) q.set('materialNo', params.materialNo);
    if (params?.companyMaterialNo) q.set('companyMaterialNo', params.companyMaterialNo);
    if (params?.nameCn) q.set('nameCn', params.nameCn);
    if (params?.nameEn) q.set('nameEn', params.nameEn);
    if (params?.mnemonicCode) q.set('mnemonicCode', params.mnemonicCode);
    if (params?.cargoCategory) q.set('cargoCategory', params.cargoCategory);
    if (params?.skuStatus) q.set('skuStatus', params.skuStatus);
    if (params?.brand) q.set('brand', params.brand);
    if (params?.goodsStatus) q.set('goodsStatus', params.goodsStatus);
    if (params?.keyword) q.set('keyword', params.keyword);
    if (params?.customerId) q.set('customerId', params.customerId);
    const qs = q.toString();
    return request<{ data: Sku[] }>(`/skus${qs ? `?${qs}` : ''}`);
  },
  createSku: (body: Record<string, unknown>) =>
    request<{ data: Sku }>('/skus', { method: 'POST', body: JSON.stringify(body) }),
  updateSku: (id: string, body: Record<string, unknown>) =>
    request<{ data: Sku }>(`/skus/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteSku: (id: string) =>
    request<{ data: Sku }>(`/skus/${id}`, { method: 'DELETE' }),
  getSku: (id: string) =>
    request<{ data: Sku }>(`/skus/${id}`),

  getSkuMasterOptions: () =>
    request<{ data: Record<string, unknown> }>('/config/sku-master-options'),

  uploadSkuImage: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<{ data: { fileUrl: string; fileName: string } }>('/skus/upload-image', {
      method: 'POST',
      body: form,
    });
  },

  listUnitDefinitions: (params?: UnitDefinitionQuery) => {
    const q = new URLSearchParams();
    if (params?.category) q.set('category', params.category);
    if (params?.subCategory) q.set('subCategory', params.subCategory);
    if (params?.unitCode) q.set('unitCode', params.unitCode);
    if (params?.nameCn) q.set('nameCn', params.nameCn);
    if (params?.nameEn) q.set('nameEn', params.nameEn);
    if (params?.remark) q.set('remark', params.remark);
    if (params?.keyword) q.set('keyword', params.keyword);
    const qs = q.toString();
    return request<{ data: UnitDefinition[] }>(`/unit-definitions${qs ? `?${qs}` : ''}`);
  },
  createUnitDefinition: (body: Record<string, unknown>) =>
    request<{ data: UnitDefinition }>('/unit-definitions', { method: 'POST', body: JSON.stringify(body) }),
  updateUnitDefinition: (id: string, body: Record<string, unknown>) =>
    request<{ data: UnitDefinition }>(`/unit-definitions/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteUnitDefinition: (id: string) =>
    request<{ data: UnitDefinition }>(`/unit-definitions/${id}`, { method: 'DELETE' }),

  // Dicts
  listDict: (type: 'packaging-types' | 'cargo-types' | 'goods-status') =>
    request<{ data: DictItem[] }>(`/dicts/${type}`),
};

export const msdsApi = {
  llmStatus: () =>
    request<{ data: { configured: boolean; endpoint: string | null; phase: string } }>(
      '/msds/llm-status',
    ),
  parseMsds: (file: File, mode: 'rule' | 'llm' | 'hybrid' = 'rule') => {
    const form = new FormData();
    form.append('file', file);
    return request<{ data: MsdsParseResult }>(`/msds/parse?mode=${mode}`, {
      method: 'POST',
      body: form,
    });
  },
  uploadMsds: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<{ data: { fileUrl: string; fileName: string } }>('/msds/upload', {
      method: 'POST',
      body: form,
    });
  },
};

export interface MsdsParseResult {
  nameCn?: string;
  nameEn?: string;
  casNo?: string;
  ghsHazardCategories?: string;
  ghsHazardItems?: string;
  ghsHazardClasses?: string;
  pictogramCodes?: string;
  pictogramNames?: string;
  signalWord?: string;
  ghsCategory?: string;
  hStatements?: string;
  pStatements?: string;
  hazardSummary?: string;
  unNo?: string;
  psn?: string;
  dgClass?: string;
  pg?: string;
  physicalForm?: string;
  flashPoint?: string;
  boilingPoint?: string;
  density?: number;
  densityUnit?: string;
  sadtSapt?: string;
  criticalQty?: number;
  storageZone?: string;
  storageConditions?: string;
  stackingLimit?: string;
  handlingRequirements?: string;
  ppeRequirements?: string;
  emergencyMeasures?: string;
  mixingTaboo?: string;
  fireFightingMeasures?: string;
  fireRisk?: string;
  msdsRevisionDate?: string;
  msdsFileUrl?: string;
  msdsFileName?: string;
  msdsParseStatus?: string;
  source: string;
  confidence: number;
}

export interface UnitDefinitionQuery {
  category?: string;
  subCategory?: string;
  unitCode?: string;
  nameCn?: string;
  nameEn?: string;
  remark?: string;
  keyword?: string;
}

export interface UnitDefinition {
  id: string;
  category: string;
  subCategory: string;
  unitCode: string;
  unitSymbol?: string;
  nameCn: string;
  nameEn?: string;
  remark?: string;
  createdBy?: string;
  createdById?: string;
  updatedBy?: string;
  updatedById?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Region {
  id: string;
  code: string;
  name: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Warehouse {
  id: string;
  regionId: string;
  code: string;
  name: string;
  region?: Region;
  createdAt?: string;
  updatedAt?: string;
}

export interface Compartment {
  id: string;
  warehouseId: string;
  code: string;
  name: string;
  storageType?: string | null;
  temperatureType?: string | null;
  areaSqm?: number | string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Zone {
  id: string;
  compartmentId: string;
  code: string;
  name: string;
  zoneType: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Location {
  id: string;
  zoneId: string;
  compartmentId: string;
  code: string;
  name?: string;
  aisle?: string;
  bay?: string;
  level?: string;
  isActive?: boolean;
  isLocked?: boolean;
  remark?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DockBerth {
  id: string;
  warehouseId: string;
  code: string;
  name: string;
  capacity: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface OrgTreeRegion extends Region {
  warehouses: (Warehouse & {
    compartments: (Compartment & {
      zones: (Zone & { locations: Location[] })[];
      locations: Location[];
    })[];
  })[];
}

export interface Owner {
  id: string;
  code: string;
  name: string;
  defaultGoodsStatus: string;
}

export interface Supplier {
  id: string;
  ownerId: string;
  code: string;
  name: string;
}

export interface Customer {
  id: string;
  ownerId: string;
  code: string;
  name: string;
}

export interface CustomerContactInfo {
  primaryContact?: string;
  position?: string;
  phone?: string;
  email?: string;
  emergencyContact?: string;
  notifyPreference?: string;
}

export interface CustomerInvoiceInfo {
  invoiceTitle?: string;
  taxId?: string;
  regPhone?: string;
  taxAddress?: string;
  bankName?: string;
  bankAccount?: string;
}

export interface CustomerFinanceInfo {
  currency?: string;
  settlementMethod?: string;
  paymentDays?: string;
  creditLimit?: string;
  invoiceType?: string;
  invoiceInfo?: CustomerInvoiceInfo;
}

export interface CustomerContractInfo {
  contractNo?: string;
  validFrom?: string;
  validTo?: string;
  rateTemplate?: string;
  additionalAgreements?: string;
  attachmentUrl?: string;
}

export interface CustomerBusinessRules {
  allowCrossDock?: boolean;
  allowReturn?: boolean;
  returnValidDays?: string;
  preferredShipChannel?: string;
  inventoryReserveStrategy?: string;
  creditControlEnabled?: boolean;
  allowNegativeStock?: boolean;
  dailyReportRecipients?: string;
}

export interface CustomerComplianceInfo {
  licenseAttachment?: string;
  legalIdAttachment?: string;
  industryLicense?: string;
  licenseValidTo?: string;
  supplierAuditPassed?: boolean;
  blacklistFlag?: boolean;
}

export interface CustomerProfile {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  shortName?: string;
  creditCode?: string;
  legalPerson?: string;
  regAddress?: string;
  businessAddress?: string;
  customerType?: string;
  industry?: string;
  customerStatus?: string;
  contactInfo?: CustomerContactInfo;
  financeInfo?: CustomerFinanceInfo;
  contractInfo?: CustomerContractInfo;
  businessRules?: CustomerBusinessRules;
  complianceInfo?: CustomerComplianceInfo;
  customerSource?: string;
  customerLevel?: string;
  estimatedOrders?: string;
  estimatedFee?: string;
  remark?: string;
  regCapital?: string;
  establishDate?: string;
  businessScope?: string;
  regStatus?: string;
  apiSource?: string;
  contact?: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CompanyLookupResult {
  fullName: string;
  creditCode: string;
  legalPerson: string;
  regAddress: string;
  regCapital?: string;
  establishDate?: string;
  businessScope?: string;
  regStatus?: string;
  industry?: string;
  source: string;
  fromCache: boolean;
}

export interface SkuUnit {
  unitCode?: string;
  unitName?: string;
  unitType?: string;
  conversionRate?: number;
  status?: string;
}

export interface SkuPackagingSpec {
  specCode?: string;
  specName?: string;
  packagingType?: string;
  level?: number;
  length?: number;
  width?: number;
  height?: number;
  netWeight?: number;
  grossWeight?: number;
  volume?: number;
  capacity?: number;
  material?: string;
  sealingReq?: string;
  stackingStd?: string;
  packQty?: number;
  status?: string;
}

export interface SkuBatchAttribute {
  attrCode?: string;
  attrName?: string;
  attrType?: string;
  controlRule?: string;
  required?: boolean;
  unique?: boolean;
  status?: string;
}

export interface SkuBarcodeRule {
  ruleCode?: string;
  ruleName?: string;
  barcodeType?: string;
  encodingRule?: string;
  symbology?: string;
  length?: number;
  prefix?: string;
  suffix?: string;
  serialDigits?: number;
  checkDigit?: string;
  generationMode?: string;
  printTemplate?: string;
  status?: string;
}

export interface SkuQcScheme {
  schemeCode?: string;
  schemeName?: string;
  qcType?: string;
  inspectionStandard?: string;
  samplingRule?: string;
  samplingRate?: number;
  samplingMethod?: string;
  inspectionItems?: string | string[];
  acceptRule?: string;
  rejectRule?: string;
  failProcess?: string;
  status?: string;
}

export interface SkuPackLevel {
  id?: string;
  level: number;
  unitCode: string;
  eaRatio: number;
  barcode?: string;
  length?: number;
  width?: number;
  height?: number;
  netWeight?: number;
  grossWeight?: number;
}

export interface SkuExtendedAttributes {
  auxiliaryUnits?: SkuUnit[];
  packagingSpecs?: SkuPackagingSpec[];
  batchAttributes?: SkuBatchAttribute[];
  barcodeRule?: SkuBarcodeRule;
  qcScheme?: SkuQcScheme;
  stockManaged?: boolean;
  stackingManaged?: boolean;
  stackingLayers?: number;
  stackingRemark?: string;
  warningDaysUnit?: string;
  widthUnit?: string;
  heightUnit?: string;
  diameter?: number;
  packagingConversions?: {
    level1?: { ratio?: number; fromUnit?: string; toQty?: number; toUnit?: string };
    level2?: { ratio?: number; fromUnit?: string; toQty?: number; toUnit?: string };
    level3?: { ratio?: number; fromUnit?: string; toQty?: number; toUnit?: string };
  };
}

export interface SkuDgAttributes {
  unNo?: string;
  casNo?: string;
  flashPoint?: string;
  pg?: string;
  dgClass?: string;
  ownerClass?: string;
  subsidiaryRisk?: string;
  acidBaseType?: string;
  fireRisk?: string;
  fireFightingMeasures?: string;
  ghsCategory?: string;
  psn?: string;
  marinePollutant?: string;
  organicInorganic?: string;
  reportThreshold?: number;
  shanghaiRestrict?: string;
  density?: number;
  densityUnit?: string;
  concentration?: string;
  tankType?: string;
  sadtSapt?: string;
  item2828?: string;
  mixingTaboo?: string;
  physicalForm?: string;
  otherAttrs?: string;
  monitoredChemical?: boolean;
  specialControlled?: boolean;
  keySupervised?: boolean;
  isMixture?: boolean;
  explosivePrecursor?: boolean;
  drugPrecursor?: boolean;
  highlyToxic?: boolean;
  isRepackaged?: boolean;
  ghsHazardCategories?: string;
  ghsHazardItems?: string;
  ghsHazardClasses?: string;
  pictogramCodes?: string;
  pictogramNames?: string;
  signalWord?: string;
  hStatements?: string;
  pStatements?: string;
  hazardSummary?: string;
  boilingPoint?: string;
  criticalQty?: number;
  storageZone?: string;
  storageConditions?: string;
  stackingLimit?: string;
  handlingRequirements?: string;
  ppeRequirements?: string;
  emergencyMeasures?: string;
  msdsFileUrl?: string;
  msdsFileName?: string;
  msdsParseStatus?: string;
  msdsRevisionDate?: string;
}

export interface SkuQueryParams {
  ownerId?: string;
  materialNo?: string;
  companyMaterialNo?: string;
  nameCn?: string;
  skuStatus?: string;
  brand?: string;
  goodsStatus?: string;
  nameEn?: string;
  mnemonicCode?: string;
  cargoCategory?: string;
  keyword?: string;
  customerId?: string;
}

export interface Sku {
  id: string;
  ownerId: string;
  materialNo: string;
  companyMaterialNo: string;
  mnemonicCode?: string;
  cargoCategory?: string;
  barcode: string;
  nameCn: string;
  nameEn: string;
  spec?: string;
  unit: string;
  cargoTypeCode: string;
  packagingTypeCode?: string;
  isChemical?: boolean;
  isDangerousGoods?: boolean;
  skuStatus?: string;
  batchManaged: boolean;
  fifoManaged?: boolean;
  temperatureManaged?: boolean;
  tempMin?: number;
  tempMax?: number;
  tempUnit?: string;
  expiryManaged: boolean;
  expiryUnit?: string;
  weightUnit?: string;
  volumeUnit?: string;
  lengthUnit?: string;
  baseWeight?: number;
  baseVolume?: number;
  dimensions?: string;
  model?: string;
  style?: string;
  color?: string;
  material?: string;
  maxStock?: number;
  minStock?: number;
  maxStockUnit?: string;
  minStockUnit?: string;
  subtitle?: string;
  brand?: string;
  goodsStatus?: string;
  imageUrl?: string;
  categoryLevel1?: string;
  categoryLevel2?: string;
  categoryLevel3?: string;
  serialManaged?: boolean;
  warningDays?: number;
  safetyStock?: number;
  safetyStockUnit?: string;
  pickPriority?: number;
  putawayPriority?: number;
  forbiddenZones?: string;
  humidityMin?: number;
  humidityMax?: number;
  isFragile?: boolean;
  isValuable?: boolean;
  isColdChain?: boolean;
  stackingRequirement?: string;
  length?: number;
  width?: number;
  height?: number;
  netWeight?: number;
  grossWeight?: number;
  packagingSpec?: string;
  cartonSpec?: string;
  palletStandard?: string;
  costPrice?: number;
  salePrice?: number;
  taxRate?: number;
  costMethod?: string;
  companyEntity?: string;
  remark?: string;
  extendedAttributes?: SkuExtendedAttributes;
  storageType?: string;
  temperatureControlType?: string;
  shelfLifeDays?: number;
  dgAttributes?: SkuDgAttributes;
  owner?: Owner;
  packLevels?: SkuPackLevel[];
}

export interface DictItem {
  code: string;
  name?: string;
  nameCn?: string;
  nameEn?: string;
  allocatable?: boolean;
}
