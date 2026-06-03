import {
  BRAND_CATEGORY_CODE_PREFIX,
  allCodesFromMap,
  formatMasterCode,
  loadCodeMap,
  maxSeqFromMasterCodes,
  nextMasterCode,
  persistCodeMap,
} from "./master-code";
import { masterStorageGetItem, masterStorageSetItem } from "./master-config-storage";

export interface BrandL2Def {
  key: string;
  label: string;
  code?: string;
}

export interface BrandL3Def {
  key: string;
  label: string;
}

export interface BrandL1Def {
  key: string;
  label: string;
  code?: string;
  children: BrandL2Def[];
}

export const BRAND_CATEGORY_CODES_KEY = "brand-category-codes";

function l2(key: string, label: string): BrandL2Def {
  return { key, label };
}

/** 预置品牌分类（一级 + 二级） */
export const DEFAULT_BRAND_CATEGORIES: BrandL1Def[] = [
  {
    key: "l1-intl",
    label: "国际品牌",
    children: [
      l2("l2-paint-intl", "涂料品牌"),
      l2("l2-chem-intl", "化工品牌"),
      l2("l2-auto-intl", "汽配品牌"),
      l2("l2-electronics-intl", "电子品牌"),
    ],
  },
  {
    key: "l1-domestic",
    label: "国产品牌",
    children: [
      l2("l2-paint-cn", "涂料品牌"),
      l2("l2-fmcg-cn", "快消品牌"),
      l2("l2-chem-cn", "化工品牌"),
      l2("l2-home-cn", "家居品牌"),
    ],
  },
  {
    key: "l1-own",
    label: "自有品牌",
    children: [l2("l2-private", "自有系列"), l2("l2-oem", "OEM 代工")],
  },
  {
    key: "l1-none",
    label: "未归类品牌",
    children: [l2("l2-other", "其他品牌")],
  },
];

export interface BrandSkuLocalQuery {
  ownerId?: string;
  materialNo?: string;
  nameCn?: string;
  nameEn?: string;
  spec?: string;
  brand?: string;
}

export const EMPTY_BRAND_SKU_QUERY: BrandSkuLocalQuery = {};

const HIDDEN_L1_KEY = "brand-category-hidden-l1";
const HIDDEN_L2_KEY = "brand-category-hidden-l2";
const HIDDEN_L3_KEY = "brand-category-hidden-l3";
const CUSTOM_L1_KEY = "brand-category-custom-l1";
const CUSTOM_L2_KEY = "brand-category-custom-l2";
const CUSTOM_L3_KEY = "brand-category-custom-l3";
const L1_LABEL_KEY = "brand-category-l1-labels";
const L2_LABEL_KEY = "brand-category-l2-labels";
const L3_LABEL_KEY = "brand-category-l3-labels";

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

export function loadCustomL1(): BrandL1Def[] {
  try {
    const raw = masterStorageGetItem(CUSTOM_L1_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function loadCustomL2(): Record<string, BrandL2Def[]> {
  try {
    const raw = masterStorageGetItem(CUSTOM_L2_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function persistCustomL1(cats: BrandL1Def[]) {
  masterStorageSetItem(CUSTOM_L1_KEY, JSON.stringify(cats));
}

export function persistCustomL2(subs: Record<string, BrandL2Def[]>) {
  masterStorageSetItem(CUSTOM_L2_KEY, JSON.stringify(subs));
}

export function loadCustomL3(): Record<string, BrandL3Def[]> {
  try {
    const raw = masterStorageGetItem(CUSTOM_L3_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function persistCustomL3(subs: Record<string, BrandL3Def[]>) {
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
  return `brand-l1-${Date.now()}-${label.slice(0, 8)}`;
}

export function makeCustomL2Key(label: string) {
  return `brand-l2-${Date.now()}-${label.slice(0, 8)}`;
}

export function makeCustomL3Key(label: string) {
  return `brand-l3-${Date.now()}-${label.slice(0, 8)}`;
}

export function l3BucketKey(l1Key: string, l2Key: string) {
  return l2DirKey(l1Key, l2Key);
}

export function isBuiltinL1(key: string) {
  return DEFAULT_BRAND_CATEGORIES.some((c) => c.key === key);
}

export function isBuiltinL2(l1Key: string, l2Key: string) {
  const l1 = DEFAULT_BRAND_CATEGORIES.find((c) => c.key === l1Key);
  return l1?.children.some((c) => c.key === l2Key) ?? false;
}

export function initBrandCategoryCodes(
  customL1: BrandL1Def[],
  customL2: Record<string, BrandL2Def[]>,
  customL3: Record<string, BrandL3Def[]>,
): Record<string, string> {
  const map = { ...loadCodeMap(BRAND_CATEGORY_CODES_KEY) };
  let seq = maxSeqFromMasterCodes(BRAND_CATEGORY_CODE_PREFIX, allCodesFromMap(map));
  const assign = (dirKey: string) => {
    if (!map[dirKey]) {
      seq += 1;
      map[dirKey] = formatMasterCode(BRAND_CATEGORY_CODE_PREFIX, seq);
    }
  };
  for (const l1 of DEFAULT_BRAND_CATEGORIES) {
    assign(l1.key);
    for (const l2 of l1.children) assign(l2DirKey(l1.key, l2.key));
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
  persistCodeMap(BRAND_CATEGORY_CODES_KEY, map);
  return map;
}

export function nextBrandCategoryCode(existing: Record<string, string>): string {
  return nextMasterCode(BRAND_CATEGORY_CODE_PREFIX, allCodesFromMap(existing));
}
