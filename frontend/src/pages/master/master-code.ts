/** 主数据顺序编码：前缀 + 五位数字，如 SP00001、PP00001、ZT00001、DW00001 */

import { masterStorageGetItem, masterStorageSetItem } from "./master-config-storage";

export const PRODUCT_CATEGORY_CODE_PREFIX = "SP";
export const BRAND_CATEGORY_CODE_PREFIX = "PP";
export const STATUS_CATEGORY_CODE_PREFIX = "ZT";
export const UNIT_DEFINITION_CODE_PREFIX = "DW";
export const BARCODE_RULE_CODE_PREFIX = "TM";

export const MASTER_CODE_DIGITS = 5;

export function formatMasterCode(prefix: string, seq: number, digits = MASTER_CODE_DIGITS): string {
  return `${prefix}${String(seq).padStart(digits, "0")}`;
}

export function maxSeqFromMasterCodes(prefix: string, codes: Iterable<string>, digits = MASTER_CODE_DIGITS): number {
  const re = new RegExp(`^${prefix}(\\d{${digits}})$`);
  let max = 0;
  for (const code of codes) {
    const m = code.match(re);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return max;
}

export function nextMasterCode(prefix: string, codes: Iterable<string>, digits = MASTER_CODE_DIGITS): string {
  return formatMasterCode(prefix, maxSeqFromMasterCodes(prefix, codes, digits) + 1, digits);
}

export function loadCodeMap(storageKey: string): Record<string, string> {
  try {
    const raw = masterStorageGetItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function persistCodeMap(storageKey: string, map: Record<string, string>) {
  masterStorageSetItem(storageKey, JSON.stringify(map));
}

export function allCodesFromMap(map: Record<string, string>): string[] {
  return Object.values(map);
}
