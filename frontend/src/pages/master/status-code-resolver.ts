import {
  DEFAULT_STATUS_CATEGORIES,
  STATUS_CATEGORY_CODES_KEY,
  initStatusCategoryCodes,
  l2DirKey,
  l3BucketKey,
  l3DirKey,
  loadCustomL1,
  loadCustomL2,
  loadCustomL3,
  loadHiddenL1,
  loadHiddenL2,
  loadHiddenL3,
  loadL1LabelOverrides,
  loadL2LabelOverrides,
  loadL3LabelOverrides,
} from "./status-category-constants";
import { STATUS_CATEGORY_CODE_PREFIX, loadCodeMap } from "./master-code";

const CODE_RE = new RegExp(`^${STATUS_CATEGORY_CODE_PREFIX}\\d{5}$`);

export function isStatusCategoryCode(value?: string | null): boolean {
  return !!value?.trim() && CODE_RE.test(value.trim());
}

export function getStatusCodeMap(): Record<string, string> {
  return initStatusCategoryCodes(loadCustomL1(), loadCustomL2(), loadCustomL3());
}

function buildLabelToCodeMap(): Map<string, string> {
  const codeMap = getStatusCodeMap();
  const labelToCode = new Map<string, string>();
  const hiddenL1 = loadHiddenL1();
  const hiddenL2 = loadHiddenL2();
  const hiddenL3 = loadHiddenL3();
  const l1o = loadL1LabelOverrides();
  const l2o = loadL2LabelOverrides();
  const l3o = loadL3LabelOverrides();
  const customL1 = loadCustomL1();
  const customL2 = loadCustomL2();
  const customL3 = loadCustomL3();

  const allL1 = [
    ...DEFAULT_STATUS_CATEGORIES.filter((c) => !hiddenL1.has(c.key)),
    ...customL1.filter((c) => !hiddenL1.has(c.key)),
  ];

  for (const l1 of allL1) {
    const l1Label = l1o[l1.key] ?? l1.label;
    const l1Code = codeMap[l1.key];
    if (l1Code) labelToCode.set(l1Label, l1Code);

    const subs = [
      ...(DEFAULT_STATUS_CATEGORIES.find((c) => c.key === l1.key)?.children ?? []),
      ...(customL2[l1.key] ?? []),
    ].filter((s) => !hiddenL2.has(l2DirKey(l1.key, s.key)));

    for (const l2 of subs) {
      const l2Label = l2o[l2DirKey(l1.key, l2.key)] ?? l2.label;
      const l2Code = codeMap[l2DirKey(l1.key, l2.key)];
      if (l2Code) labelToCode.set(l2Label, l2Code);

      for (const l3 of (customL3[l3BucketKey(l1.key, l2.key)] ?? []).filter(
        (x) => !hiddenL3.has(l3DirKey(l1.key, l2.key, x.key)),
      )) {
        const l3Label = l3o[l3DirKey(l1.key, l2.key, l3.key)] ?? l3.label;
        const l3Code = codeMap[l3DirKey(l1.key, l2.key, l3.key)];
        if (l3Code) labelToCode.set(l3Label, l3Code);
      }
    }
  }
  return labelToCode;
}

function buildCodeToLabelMap(): Map<string, string> {
  const labelToCode = buildLabelToCodeMap();
  const codeToLabel = new Map<string, string>();
  for (const [label, code] of labelToCode) {
    if (!codeToLabel.has(code)) codeToLabel.set(code, label);
  }
  return codeToLabel;
}

/** 将 SKU 上的 goodsStatus 规范为编码（兼容历史中文名称） */
export function normalizeGoodsStatusCode(value?: string | null): string {
  const t = value?.trim();
  if (!t) return "";
  if (isStatusCategoryCode(t)) return t;
  return buildLabelToCodeMap().get(t) ?? t;
}

export function resolveStatusLabel(code?: string | null): string {
  const t = code?.trim();
  if (!t) return "(无状态)";
  if (!isStatusCategoryCode(t)) return t;
  return buildCodeToLabelMap().get(t) ?? t;
}

export function buildStatusSelectOptions(): { value: string; label: string }[] {
  const codeMap = getStatusCodeMap();
  const hiddenL1 = loadHiddenL1();
  const hiddenL2 = loadHiddenL2();
  const hiddenL3 = loadHiddenL3();
  const l2o = loadL2LabelOverrides();
  const l3o = loadL3LabelOverrides();
  const customL2 = loadCustomL2();
  const customL3 = loadCustomL3();
  const options: { value: string; label: string }[] = [];
  const seen = new Set<string>();

  for (const l1 of DEFAULT_STATUS_CATEGORIES.filter((c) => !hiddenL1.has(c.key))) {
    for (const l2 of l1.children.filter((s) => !hiddenL2.has(l2DirKey(l1.key, s.key)))) {
      const code = codeMap[l2DirKey(l1.key, l2.key)];
      if (!code || seen.has(code)) continue;
      seen.add(code);
      options.push({ value: code, label: l2o[l2DirKey(l1.key, l2.key)] ?? l2.label });
      for (const l3 of (customL3[l3BucketKey(l1.key, l2.key)] ?? []).filter(
        (x) => !hiddenL3.has(l3DirKey(l1.key, l2.key, x.key)),
      )) {
        const l3Code = codeMap[l3DirKey(l1.key, l2.key, l3.key)];
        if (!l3Code || seen.has(l3Code)) continue;
        seen.add(l3Code);
        options.push({
          value: l3Code,
          label: l3o[l3DirKey(l1.key, l2.key, l3.key)] ?? l3.label,
        });
      }
    }
  }

  for (const l1 of loadCustomL1().filter((c) => !hiddenL1.has(c.key))) {
    for (const l2 of (customL2[l1.key] ?? []).filter((s) => !hiddenL2.has(l2DirKey(l1.key, s.key)))) {
      const code = codeMap[l2DirKey(l1.key, l2.key)];
      if (!code || seen.has(code)) continue;
      seen.add(code);
      options.push({ value: code, label: l2o[l2DirKey(l1.key, l2.key)] ?? l2.label });
    }
  }

  return options.sort((a, b) => a.label.localeCompare(b.label, "zh"));
}

export function getDirCodeFromMap(dirKey: string, codeMap?: Record<string, string>): string {
  const map = codeMap ?? getStatusCodeMap();
  return map[dirKey] ?? loadCodeMap(STATUS_CATEGORY_CODES_KEY)[dirKey] ?? "";
}
