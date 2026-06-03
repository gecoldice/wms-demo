import { DEMO_USER } from "./unit-config-constants";
import { masterStorageGetItem, masterStorageSetItem } from "./master-config-storage";

export interface WarehouseEntryMeta {
  remark?: string;
  /** 库位名称（库位编码存 DB，名称可存本地元数据） */
  aliasName?: string;
  createdBy?: string;
  createdById?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedById?: string;
  updatedAt?: string;
}

const META_KEY = "warehouse-entry-meta";

function loadMap(): Record<string, WarehouseEntryMeta> {
  try {
    const raw = masterStorageGetItem(META_KEY);
    return raw ? (JSON.parse(raw) as Record<string, WarehouseEntryMeta>) : {};
  } catch {
    return {};
  }
}

function persistMap(map: Record<string, WarehouseEntryMeta>) {
  masterStorageSetItem(META_KEY, JSON.stringify(map));
}

export function warehouseMetaKey(level: string, id: string) {
  return `${level}:${id}`;
}

export function loadWarehouseMetaMap(): Record<string, WarehouseEntryMeta> {
  return loadMap();
}

export function getWarehouseMeta(level: string, id: string): WarehouseEntryMeta {
  return loadMap()[warehouseMetaKey(level, id)] ?? {};
}

export function touchWarehouseMeta(
  level: string,
  id: string,
  patch?: Partial<WarehouseEntryMeta>,
  isNew?: boolean,
): WarehouseEntryMeta {
  const map = loadMap();
  const key = warehouseMetaKey(level, id);
  const now = new Date().toISOString();
  const base = map[key] ?? {
    createdBy: DEMO_USER.name,
    createdById: DEMO_USER.id,
    createdAt: now,
  };
  const next: WarehouseEntryMeta = {
    ...base,
    ...patch,
    updatedBy: DEMO_USER.name,
    updatedById: DEMO_USER.id,
    updatedAt: now,
    createdBy: base.createdBy ?? DEMO_USER.name,
    createdById: base.createdById ?? DEMO_USER.id,
    createdAt: base.createdAt ?? now,
  };
  if (isNew) {
    next.createdBy = DEMO_USER.name;
    next.createdById = DEMO_USER.id;
    next.createdAt = now;
  }
  map[key] = next;
  persistMap(map);
  return next;
}

export function deleteWarehouseMeta(level: string, id: string) {
  const map = loadMap();
  delete map[warehouseMetaKey(level, id)];
  persistMap(map);
}

export function formatWarehouseTime(iso?: string) {
  return iso ? new Date(iso).toLocaleString() : "";
}
