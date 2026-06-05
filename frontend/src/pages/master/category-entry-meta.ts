import { DEMO_USER } from "./unit-config-constants";
import { masterStorageGetItem, masterStorageSetItem } from "./master-config-storage";

export interface CategoryEntryMeta {
  nameEn?: string;
  remark?: string;
  /** 温藏类型（温度规格明细） */
  storageType?: string;
  tempMin?: number;
  tempMax?: number;
  createdBy?: string;
  createdById?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedById?: string;
  updatedAt?: string;
}

const PRODUCT_META_KEY = "product-category-entry-meta";
const BRAND_META_KEY = "brand-category-entry-meta";
const STATUS_META_KEY = "status-category-entry-meta";

function loadMap(key: string): Record<string, CategoryEntryMeta> {
  try {
    const raw = masterStorageGetItem(key);
    return raw ? (JSON.parse(raw) as Record<string, CategoryEntryMeta>) : {};
  } catch {
    return {};
  }
}

function persistMap(key: string, map: Record<string, CategoryEntryMeta>) {
  masterStorageSetItem(key, JSON.stringify(map));
}

export function loadProductCategoryMeta(): Record<string, CategoryEntryMeta> {
  return loadMap(PRODUCT_META_KEY);
}

export function loadBrandCategoryMeta(): Record<string, CategoryEntryMeta> {
  return loadMap(BRAND_META_KEY);
}

export function persistProductCategoryMeta(map: Record<string, CategoryEntryMeta>) {
  persistMap(PRODUCT_META_KEY, map);
}

export function persistBrandCategoryMeta(map: Record<string, CategoryEntryMeta>) {
  persistMap(BRAND_META_KEY, map);
}

export function loadStatusCategoryMeta(): Record<string, CategoryEntryMeta> {
  return loadMap(STATUS_META_KEY);
}

export function persistStatusCategoryMeta(map: Record<string, CategoryEntryMeta>) {
  persistMap(STATUS_META_KEY, map);
}

export function defaultCategoryMeta(): CategoryEntryMeta {
  const now = new Date().toISOString();
  return {
    createdBy: DEMO_USER.name,
    createdById: DEMO_USER.id,
    createdAt: now,
    updatedBy: DEMO_USER.name,
    updatedById: DEMO_USER.id,
    updatedAt: now,
  };
}

export function touchCategoryMeta(
  existing: CategoryEntryMeta | undefined,
  patch?: Partial<CategoryEntryMeta>,
): CategoryEntryMeta {
  const base = existing ?? defaultCategoryMeta();
  const now = new Date().toISOString();
  return {
    ...base,
    ...patch,
    updatedBy: DEMO_USER.name,
    updatedById: DEMO_USER.id,
    updatedAt: now,
    createdBy: base.createdBy ?? DEMO_USER.name,
    createdById: base.createdById ?? DEMO_USER.id,
    createdAt: base.createdAt ?? now,
  };
}

export function formatMetaTime(iso?: string) {
  return iso ? new Date(iso).toLocaleString() : "";
}

export function ensureCategoryMetaKeys(
  dirKeys: string[],
  load: () => Record<string, CategoryEntryMeta>,
  persist: (map: Record<string, CategoryEntryMeta>) => void,
): Record<string, CategoryEntryMeta> {
  const map = { ...load() };
  let changed = false;
  for (const key of dirKeys) {
    if (!map[key]) {
      map[key] = defaultCategoryMeta();
      changed = true;
    }
  }
  if (changed) persist(map);
  return map;
}
