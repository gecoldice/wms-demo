import {
  STATUS_CATEGORY_CODE_PREFIX,
  allCodesFromMap,
  formatMasterCode,
  loadCodeMap,
  maxSeqFromMasterCodes,
  nextMasterCode,
  persistCodeMap,
} from "./master-code";
import { masterStorageGetItem, masterStorageSetItem } from "./master-config-storage";

export interface StatusL2Def {
  key: string;
  label: string;
  code?: string;
}

export interface StatusL3Def {
  key: string;
  label: string;
  code?: string;
}

export interface StatusL1Def {
  key: string;
  label: string;
  code?: string;
  children: StatusL2Def[];
}

export const STATUS_CATEGORY_CODES_KEY = "status-category-codes";

function l2(key: string, label: string): StatusL2Def {
  return { key, label };
}

/** 预置货物状态（二级目录，挂在「货物状态」下） */
export const PRESET_STATUS_LABELS = [
  "良好",
  "报废",
  "变形",
  "查验",
  "二次封箱",
  "封存",
  "改包装",
  "过期",
  "零头",
  "内好外破",
  "内破外好",
  "破损",
  "全破",
  "释放",
  "渗漏",
  "手写批号",
  "生锈",
  "退货",
  "污染",
  "无桶盖",
  "销毁",
  "异常",
  "样品",
  "已热封",
  "脏污",
  "取样",
  "待处理",
  "BLOCK",
  "正常",
  "损坏",
  "一级变形",
  "二级变形",
  "三级变形",
  "隔离",
  "标签异常",
  "桶盖异常",
  "退回",
  "召回",
  "待质检",
  "REWORK",
  "合格品",
] as const;

function presetL2Key(label: string) {
  return `l2-${label.replace(/\s+/g, "-")}`;
}

export const DEFAULT_STATUS_CATEGORIES: StatusL1Def[] = [
  {
    key: "l1-goods-status",
    label: "货物状态",
    children: PRESET_STATUS_LABELS.map((label) => l2(presetL2Key(label), label)),
  },
];

export interface StatusSkuLocalQuery {
  ownerId?: string;
  materialNo?: string;
  nameCn?: string;
  nameEn?: string;
  spec?: string;
  brand?: string;
  category?: string;
  goodsStatus?: string;
}

export const EMPTY_STATUS_SKU_QUERY: StatusSkuLocalQuery = {};

const HIDDEN_L1_KEY = "status-category-hidden-l1";
const HIDDEN_L2_KEY = "status-category-hidden-l2";
const HIDDEN_L3_KEY = "status-category-hidden-l3";
const CUSTOM_L1_KEY = "status-category-custom-l1";
const CUSTOM_L2_KEY = "status-category-custom-l2";
const CUSTOM_L3_KEY = "status-category-custom-l3";
const L1_LABEL_KEY = "status-category-l1-labels";
const L2_LABEL_KEY = "status-category-l2-labels";
const L3_LABEL_KEY = "status-category-l3-labels";

export function l2DirKey(l1Key: string, l2Key: string) {
  return `${l1Key}:${l2Key}`;
}

export function l3DirKey(l1Key: string, l2Key: string, l3Key: string) {
  return `${l1Key}:${l2Key}:${l3Key}`;
}

export function loadHiddenL1(): Set<string> {
  try {
    const raw = masterStorageGetItem(HIDDEN_L1_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

export function loadHiddenL2(): Set<string> {
  try {
    const raw = masterStorageGetItem(HIDDEN_L2_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

export function persistHiddenL1(keys: Set<string>) {
  masterStorageSetItem(HIDDEN_L1_KEY, JSON.stringify([...keys]));
}

export function persistHiddenL2(keys: Set<string>) {
  masterStorageSetItem(HIDDEN_L2_KEY, JSON.stringify([...keys]));
}

export function loadHiddenL3(): Set<string> {
  try {
    const raw = masterStorageGetItem(HIDDEN_L3_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

export function persistHiddenL3(keys: Set<string>) {
  masterStorageSetItem(HIDDEN_L3_KEY, JSON.stringify([...keys]));
}

export function loadCustomL1(): StatusL1Def[] {
  try {
    const raw = masterStorageGetItem(CUSTOM_L1_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function loadCustomL2(): Record<string, StatusL2Def[]> {
  try {
    const raw = masterStorageGetItem(CUSTOM_L2_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function persistCustomL1(cats: StatusL1Def[]) {
  masterStorageSetItem(CUSTOM_L1_KEY, JSON.stringify(cats));
}

export function persistCustomL2(subs: Record<string, StatusL2Def[]>) {
  masterStorageSetItem(CUSTOM_L2_KEY, JSON.stringify(subs));
}

export function loadCustomL3(): Record<string, StatusL3Def[]> {
  try {
    const raw = masterStorageGetItem(CUSTOM_L3_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function persistCustomL3(subs: Record<string, StatusL3Def[]>) {
  masterStorageSetItem(CUSTOM_L3_KEY, JSON.stringify(subs));
}

export function loadL1LabelOverrides(): Record<string, string> {
  try {
    const raw = masterStorageGetItem(L1_LABEL_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function loadL2LabelOverrides(): Record<string, string> {
  try {
    const raw = masterStorageGetItem(L2_LABEL_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function persistL1LabelOverrides(v: Record<string, string>) {
  masterStorageSetItem(L1_LABEL_KEY, JSON.stringify(v));
}

export function persistL2LabelOverrides(v: Record<string, string>) {
  masterStorageSetItem(L2_LABEL_KEY, JSON.stringify(v));
}

export function loadL3LabelOverrides(): Record<string, string> {
  try {
    const raw = masterStorageGetItem(L3_LABEL_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function persistL3LabelOverrides(v: Record<string, string>) {
  masterStorageSetItem(L3_LABEL_KEY, JSON.stringify(v));
}

export function makeCustomL1Key(label: string) {
  return `status-l1-${Date.now()}-${label.slice(0, 8)}`;
}

export function makeCustomL2Key(label: string) {
  return `status-l2-${Date.now()}-${label.slice(0, 8)}`;
}

export function makeCustomL3Key(label: string) {
  return `status-l3-${Date.now()}-${label.slice(0, 8)}`;
}

export function l3BucketKey(l1Key: string, l2Key: string) {
  return l2DirKey(l1Key, l2Key);
}

export function isBuiltinL1(key: string) {
  return DEFAULT_STATUS_CATEGORIES.some((c) => c.key === key);
}

export function isBuiltinL2(l1Key: string, l2Key: string) {
  const l1 = DEFAULT_STATUS_CATEGORIES.find((c) => c.key === l1Key);
  return l1?.children.some((c) => c.key === l2Key) ?? false;
}

/** 为预置与已存目录补齐 ZT 编码（仅补缺，不覆盖已有） */
export function initStatusCategoryCodes(
  customL1: StatusL1Def[],
  customL2: Record<string, StatusL2Def[]>,
  customL3: Record<string, StatusL3Def[]>,
): Record<string, string> {
  const map = { ...loadCodeMap(STATUS_CATEGORY_CODES_KEY) };
  let seq = maxSeqFromMasterCodes(STATUS_CATEGORY_CODE_PREFIX, allCodesFromMap(map));
  const assign = (dirKey: string) => {
    if (!map[dirKey]) {
      seq += 1;
      map[dirKey] = formatMasterCode(STATUS_CATEGORY_CODE_PREFIX, seq);
    }
  };
  for (const l1 of DEFAULT_STATUS_CATEGORIES) {
    assign(l1.key);
    for (const l2 of l1.children) {
      assign(l2DirKey(l1.key, l2.key));
    }
  }
  for (const l1 of customL1) {
    assign(l1.key);
    for (const l2 of customL2[l1.key] ?? []) {
      assign(l2DirKey(l1.key, l2.key));
      for (const l3 of customL3[l3BucketKey(l1.key, l2.key)] ?? []) {
        assign(l3DirKey(l1.key, l2.key, l3.key));
      }
    }
  }
  for (const [bucket, l3List] of Object.entries(customL3)) {
    const [l1Key, l2Key] = bucket.split(":");
    if (l1Key && l2Key) {
      for (const l3 of l3List) assign(l3DirKey(l1Key, l2Key, l3.key));
    }
  }
  persistCodeMap(STATUS_CATEGORY_CODES_KEY, map);
  return map;
}

export function nextStatusCategoryCode(existing: Record<string, string>): string {
  return nextMasterCode(STATUS_CATEGORY_CODE_PREFIX, allCodesFromMap(existing));
}
