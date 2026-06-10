import { STORAGE_TYPE_OPTIONS } from "./SkuExtendedSections";
import { loadStatusCategoryMeta } from "./category-entry-meta";
import {
  DEFAULT_STATUS_CATEGORIES,
  TEMPERATURE_L1_KEY,
  l2DirKey,
  loadCustomL2,
  loadHiddenL2,
  loadL2LabelOverrides,
} from "./status-category-constants";

export { TEMPERATURE_L1_KEY };

export interface TemperatureSpec {
  storageType: string;
  tempMin?: number;
  tempMax?: number;
}

/** 从预置标签解析温藏类型与温度区间，如「常温(15-25℃)」 */
export function parseTemperaturePresetLabel(label: string): TemperatureSpec {
  const trimmed = label.trim();
  const rangeMatch = trimmed.match(/^(.+?)\((-?\d+(?:\.\d+)?)\s*[-~～]\s*(-?\d+(?:\.\d+)?)\s*℃\)$/);
  if (rangeMatch) {
    return {
      storageType: rangeMatch[1].trim(),
      tempMin: Number(rangeMatch[2]),
      tempMax: Number(rangeMatch[3]),
    };
  }
  const belowMatch = trimmed.match(/^(.+?)\((-?\d+(?:\.\d+)?)\s*℃以下\)$/);
  if (belowMatch) {
    return {
      storageType: belowMatch[1].trim(),
      tempMax: Number(belowMatch[2]),
    };
  }
  const plusMinusMatch = trimmed.match(/^(.+?)\((\d+(?:\.\d+)?)\s*±\s*(\d+(?:\.\d+)?)\s*℃\)$/);
  if (plusMinusMatch) {
    const center = Number(plusMinusMatch[2]);
    const delta = Number(plusMinusMatch[3]);
    return {
      storageType: plusMinusMatch[1].trim(),
      tempMin: center - delta,
      tempMax: center + delta,
    };
  }
  for (const st of STORAGE_TYPE_OPTIONS) {
    if (trimmed.startsWith(st)) {
      return { storageType: st };
    }
  }
  return { storageType: trimmed.split("(")[0]?.trim() || trimmed };
}

export function resolveTemperatureSpec(
  dirKey: string,
  nameCn: string,
  meta?: { storageType?: string; tempMin?: number; tempMax?: number },
): TemperatureSpec {
  if (meta?.storageType) {
    return {
      storageType: meta.storageType,
      tempMin: meta.tempMin,
      tempMax: meta.tempMax,
    };
  }
  return parseTemperaturePresetLabel(nameCn);
}

export function formatTemperatureRange(spec: TemperatureSpec): string {
  if (spec.tempMin != null && spec.tempMax != null) {
    return `${spec.tempMin}~${spec.tempMax}℃`;
  }
  if (spec.tempMax != null && spec.tempMin == null) {
    return `${spec.tempMax}℃以下`;
  }
  if (spec.tempMin != null) {
    return `${spec.tempMin}℃以上`;
  }
  return "";
}

export function loadTemperatureStorageOptions(): { value: string; label: string }[] {
  const meta = loadStatusCategoryMeta();
  const customL2 = loadCustomL2();
  const hiddenL2 = loadHiddenL2();
  const l2o = loadL2LabelOverrides();
  const builtin = DEFAULT_STATUS_CATEGORIES.find((c) => c.key === TEMPERATURE_L1_KEY)?.children ?? [];
  const custom = customL2[TEMPERATURE_L1_KEY] ?? [];
  const subs = [
    ...builtin.filter((s) => !hiddenL2.has(l2DirKey(TEMPERATURE_L1_KEY, s.key))),
    ...custom.filter((s) => !hiddenL2.has(l2DirKey(TEMPERATURE_L1_KEY, s.key))),
  ];
  const options = subs.map((s) => {
    const label = l2o[l2DirKey(TEMPERATURE_L1_KEY, s.key)] ?? s.label;
    const dirKey = l2DirKey(TEMPERATURE_L1_KEY, s.key);
    const spec = resolveTemperatureSpec(dirKey, label, meta[dirKey]);
    const range = formatTemperatureRange(spec);
    return {
      value: spec.storageType,
      label: range ? `${spec.storageType}（${range}）` : spec.storageType,
    };
  });
  if (options.length) return options;
  return STORAGE_TYPE_OPTIONS.map((v) => ({ value: v, label: v }));
}

export function isTemperatureCategory(l1Key: string): boolean {
  return l1Key === TEMPERATURE_L1_KEY;
}

/** 加载状态分类中全部温藏规格（含温度区间） */
export function loadAllTemperatureSpecs(): TemperatureSpec[] {
  const meta = loadStatusCategoryMeta();
  const customL2 = loadCustomL2();
  const hiddenL2 = loadHiddenL2();
  const l2o = loadL2LabelOverrides();
  const builtin = DEFAULT_STATUS_CATEGORIES.find((c) => c.key === TEMPERATURE_L1_KEY)?.children ?? [];
  const custom = customL2[TEMPERATURE_L1_KEY] ?? [];
  const subs = [
    ...builtin.filter((s) => !hiddenL2.has(l2DirKey(TEMPERATURE_L1_KEY, s.key))),
    ...custom.filter((s) => !hiddenL2.has(l2DirKey(TEMPERATURE_L1_KEY, s.key))),
  ];
  return subs.map((s) => {
    const label = l2o[l2DirKey(TEMPERATURE_L1_KEY, s.key)] ?? s.label;
    const dirKey = l2DirKey(TEMPERATURE_L1_KEY, s.key);
    return resolveTemperatureSpec(dirKey, label, meta[dirKey]);
  });
}

function rangeContains(spec: TemperatureSpec, min?: number, max?: number): boolean {
  if (min == null && max == null) return false;
  const lo = min ?? max!;
  const hi = max ?? min!;
  const specLo = spec.tempMin ?? -Infinity;
  const specHi = spec.tempMax ?? Infinity;
  return lo >= specLo && hi <= specHi;
}

/** 根据 SKU 填写的温度上下限，匹配配置中的温藏类型 */
export function matchStorageTypeFromRange(tempMin?: number, tempMax?: number): string | undefined {
  if (tempMin == null && tempMax == null) return undefined;
  const specs = loadAllTemperatureSpecs();
  const exact = specs.find((s) => rangeContains(s, tempMin, tempMax));
  if (exact) return exact.storageType;
  const lo = tempMin ?? tempMax!;
  const hi = tempMax ?? tempMin!;
  const center = (lo + hi) / 2;
  let best: { spec: TemperatureSpec; dist: number } | undefined;
  for (const spec of specs) {
    if (spec.tempMin == null && spec.tempMax == null) continue;
    const specLo = spec.tempMin ?? spec.tempMax!;
    const specHi = spec.tempMax ?? spec.tempMin!;
    const specCenter = (specLo + specHi) / 2;
    const dist = Math.abs(center - specCenter);
    if (center >= specLo - 5 && center <= specHi + 5) {
      if (!best || dist < best.dist) best = { spec, dist };
    }
  }
  return best?.spec.storageType;
}
