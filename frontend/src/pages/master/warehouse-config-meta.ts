import { masterStorageGetItem, masterStorageSetItem } from "./master-config-storage";

export interface WarehouseContact {
  name: string;
  title: string;
  contact: string;
}

export interface EquipmentItem {
  name: string;
  count: number;
}

export interface OrgConfigInfo {
  contacts: WarehouseContact[];
  staffCustomerService: number;
  staffOnSite: number;
  forklifts: EquipmentItem[];
  otherEquipment: EquipmentItem[];
}

export interface CompartmentExtMeta {
  warehouseType?: string;
  areaSqm?: number;
}

const ORG_CONFIG_KEY = "warehouse-org-config";
const COMPARTMENT_EXT_KEY = "warehouse-compartment-ext";

function loadJson<T>(key: string): Record<string, T> {
  try {
    const raw = masterStorageGetItem(key);
    return raw ? (JSON.parse(raw) as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function persistJson<T>(key: string, map: Record<string, T>) {
  masterStorageSetItem(key, JSON.stringify(map));
}

export const DEFAULT_ORG_CONFIG: OrgConfigInfo = {
  contacts: [],
  staffCustomerService: 0,
  staffOnSite: 0,
  forklifts: [
    { name: "平衡重", count: 0 },
    { name: "高叉", count: 0 },
  ],
  otherEquipment: [],
};

export function getOrgConfig(level: "region" | "warehouse", id: string): OrgConfigInfo {
  const map = loadJson<OrgConfigInfo>(ORG_CONFIG_KEY);
  const row = map[`${level}:${id}`];
  if (!row) return { ...DEFAULT_ORG_CONFIG, contacts: [], forklifts: [...DEFAULT_ORG_CONFIG.forklifts], otherEquipment: [] };
  return {
    ...DEFAULT_ORG_CONFIG,
    ...row,
    contacts: row.contacts ?? [],
    forklifts: row.forklifts?.length ? row.forklifts : [...DEFAULT_ORG_CONFIG.forklifts],
    otherEquipment: row.otherEquipment ?? [],
  };
}

export function saveOrgConfig(level: "region" | "warehouse", id: string, config: OrgConfigInfo) {
  const map = loadJson<OrgConfigInfo>(ORG_CONFIG_KEY);
  map[`${level}:${id}`] = config;
  persistJson(ORG_CONFIG_KEY, map);
}

export function getCompartmentExt(id: string): CompartmentExtMeta {
  return loadJson<CompartmentExtMeta>(COMPARTMENT_EXT_KEY)[id] ?? {};
}

export function saveCompartmentExt(id: string, patch: CompartmentExtMeta) {
  const map = loadJson<CompartmentExtMeta>(COMPARTMENT_EXT_KEY);
  map[id] = { ...map[id], ...patch };
  persistJson(COMPARTMENT_EXT_KEY, map);
}
