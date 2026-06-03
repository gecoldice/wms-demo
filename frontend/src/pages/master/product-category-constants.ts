import {
  PRODUCT_CATEGORY_CODE_PREFIX,
  allCodesFromMap,
  formatMasterCode,
  loadCodeMap,
  maxSeqFromMasterCodes,
  nextMasterCode,
  persistCodeMap,
} from "./master-code";
import { masterStorageGetItem, masterStorageSetItem } from "./master-config-storage";

export interface CategoryL2Def {
  key: string;
  label: string;
  code?: string;
}

export interface CategoryL3Def {
  key: string;
  label: string;
  code?: string;
}

export interface CategoryL1Def {
  key: string;
  label: string;
  code?: string;
  children: CategoryL2Def[];
}

export const PRODUCT_CATEGORY_CODES_KEY = "product-category-codes";

function l2(key: string, label: string): CategoryL2Def {
  return { key, label };
}

/** 预置商品分类（一级 + 二级） */
export const DEFAULT_PRODUCT_CATEGORIES: CategoryL1Def[] = [
  {
    key: "l1-chemical",
    label: "化工类",
    children: [
      l2("l2-paint", "涂料油漆"),
      l2("l2-adhesive", "胶黏剂"),
      l2("l2-cleaner", "清洗剂"),
      l2("l2-solvent", "稀释剂 / 溶剂"),
      l2("l2-daily-chem", "日化原料"),
      l2("l2-additive", "助剂添加剂"),
      l2("l2-resin", "树脂原料"),
      l2("l2-ink", "油墨耗材"),
      l2("l2-rust", "防锈防护剂"),
      l2("l2-waterproof", "防水材料"),
    ],
  },
  {
    key: "l1-new-energy",
    label: "新能源类",
    children: [
      l2("l2-li-battery", "锂电池"),
      l2("l2-cell-pack", "电芯电池组"),
      l2("l2-battery-part", "电池配件"),
      l2("l2-storage", "储能设备"),
      l2("l2-pv", "光伏组件"),
      l2("l2-harness", "新能源线束"),
      l2("l2-electrolyte", "电池电解液"),
      l2("l2-separator", "电池隔膜"),
      l2("l2-cathode", "正极材料"),
    ],
  },
  {
    key: "l1-semiconductor",
    label: "芯片半导体",
    children: [l2("l2-memory", "存储芯片"), l2("l2-discrete", "分立半导体")],
  },
  {
    key: "l1-fmcg",
    label: "快消品类",
    children: [
      l2("l2-snack", "休闲食品"),
      l2("l2-beverage", "酒水饮料"),
      l2("l2-grain", "粮油副食"),
      l2("l2-daily-goods", "日用百货"),
      l2("l2-personal-care", "个人洗护"),
      l2("l2-home-clean", "家居清洁"),
      l2("l2-baby", "母婴用品"),
      l2("l2-beauty", "美妆护肤"),
      l2("l2-textile", "针织家纺"),
    ],
  },
  {
    key: "l1-packaging",
    label: "包装物料类",
    children: [
      l2("l2-paper", "纸质包装"),
      l2("l2-plastic", "塑料包装"),
      l2("l2-wood", "木制包装"),
      l2("l2-tape", "捆扎胶带"),
      l2("l2-buffer", "缓冲防护材料"),
      l2("l2-label", "标签标识"),
      l2("l2-container", "容器瓶罐"),
    ],
  },
  {
    key: "l1-electronics",
    label: "电子电器类",
    children: [
      l2("l2-digital", "消费数码"),
      l2("l2-appliance", "家电整机"),
      l2("l2-accessory", "电子配件"),
      l2("l2-lighting", "灯具照明"),
    ],
  },
  {
    key: "l1-safety",
    label: "劳保安防类",
    children: [
      l2("l2-ppe", "防护用品"),
      l2("l2-fire", "消防器材"),
      l2("l2-security", "安防设备"),
      l2("l2-work-protect", "作业防护器具"),
    ],
  },
  {
    key: "l1-medical",
    label: "医药日化类",
    children: [
      l2("l2-disinfect", "消杀用品"),
      l2("l2-medical-consumable", "医用耗材"),
      l2("l2-health", "保健用品"),
      l2("l2-oral", "口腔护理"),
      l2("l2-fragrance", "香氛洗护"),
    ],
  },
  {
    key: "l1-auto",
    label: "汽配 / 车用品类",
    children: [
      l2("l2-car-care", "车用养护品"),
      l2("l2-car-accessory", "车载用品"),
      l2("l2-interior", "汽车内饰件"),
      l2("l2-car-cleaner", "车用清洁剂"),
    ],
  },
  {
    key: "l1-home",
    label: "家居日用类",
    children: [
      l2("l2-kitchen", "厨具餐具"),
      l2("l2-storage-item", "收纳用品"),
      l2("l2-garden", "园艺用品"),
      l2("l2-kitchen-part", "厨卫配件"),
    ],
  },
];

export interface SkuLocalQuery {
  ownerId?: string;
  materialNo?: string;
  nameCn?: string;
  nameEn?: string;
  spec?: string;
  brand?: string;
  category?: string;
}

export const EMPTY_SKU_QUERY: SkuLocalQuery = {};

const HIDDEN_L1_KEY = "product-category-hidden-l1";
const HIDDEN_L2_KEY = "product-category-hidden-l2";
const HIDDEN_L3_KEY = "product-category-hidden-l3";
const CUSTOM_L1_KEY = "product-category-custom-l1";
const CUSTOM_L2_KEY = "product-category-custom-l2";
const CUSTOM_L3_KEY = "product-category-custom-l3";
const L1_LABEL_KEY = "product-category-l1-labels";
const L2_LABEL_KEY = "product-category-l2-labels";
const L3_LABEL_KEY = "product-category-l3-labels";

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

export function loadCustomL1(): CategoryL1Def[] {
  try {
    const raw = masterStorageGetItem(CUSTOM_L1_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function loadCustomL2(): Record<string, CategoryL2Def[]> {
  try {
    const raw = masterStorageGetItem(CUSTOM_L2_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function persistCustomL1(cats: CategoryL1Def[]) {
  masterStorageSetItem(CUSTOM_L1_KEY, JSON.stringify(cats));
}

export function persistCustomL2(subs: Record<string, CategoryL2Def[]>) {
  masterStorageSetItem(CUSTOM_L2_KEY, JSON.stringify(subs));
}

export function loadCustomL3(): Record<string, CategoryL3Def[]> {
  try {
    const raw = masterStorageGetItem(CUSTOM_L3_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function persistCustomL3(subs: Record<string, CategoryL3Def[]>) {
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
  return `custom-l1-${Date.now()}-${label.slice(0, 8)}`;
}

export function makeCustomL2Key(label: string) {
  return `custom-l2-${Date.now()}-${label.slice(0, 8)}`;
}

export function makeCustomL3Key(label: string) {
  return `custom-l3-${Date.now()}-${label.slice(0, 8)}`;
}

export function l3BucketKey(l1Key: string, l2Key: string) {
  return l2DirKey(l1Key, l2Key);
}

export function isBuiltinL1(key: string) {
  return DEFAULT_PRODUCT_CATEGORIES.some((c) => c.key === key);
}

export function isBuiltinL2(l1Key: string, l2Key: string) {
  const l1 = DEFAULT_PRODUCT_CATEGORIES.find((c) => c.key === l1Key);
  return l1?.children.some((c) => c.key === l2Key) ?? false;
}

/** 为预置与已存目录补齐 SP 编码（仅补缺，不覆盖已有） */
export function initProductCategoryCodes(
  customL1: CategoryL1Def[],
  customL2: Record<string, CategoryL2Def[]>,
  customL3: Record<string, CategoryL3Def[]>,
): Record<string, string> {
  const map = { ...loadCodeMap(PRODUCT_CATEGORY_CODES_KEY) };
  let seq = maxSeqFromMasterCodes(PRODUCT_CATEGORY_CODE_PREFIX, allCodesFromMap(map));
  const assign = (dirKey: string) => {
    if (!map[dirKey]) {
      seq += 1;
      map[dirKey] = formatMasterCode(PRODUCT_CATEGORY_CODE_PREFIX, seq);
    }
  };
  for (const l1 of DEFAULT_PRODUCT_CATEGORIES) {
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
  persistCodeMap(PRODUCT_CATEGORY_CODES_KEY, map);
  return map;
}

export function nextProductCategoryCode(existing: Record<string, string>): string {
  return nextMasterCode(PRODUCT_CATEGORY_CODE_PREFIX, allCodesFromMap(existing));
}
