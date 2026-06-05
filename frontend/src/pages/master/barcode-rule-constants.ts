import { DEMO_USER } from "./unit-config-constants";
import { masterStorageGetItem, masterStorageSetItem } from "./master-config-storage";
import { BARCODE_RULE_CODE_PREFIX, nextMasterCode } from "./master-code";

export interface BarcodeRuleCategory {
  key: string;
  label: string;
}

export interface BarcodeRuleDefinition {
  id: string;
  category: string;
  ruleCode: string;
  ruleName: string;
  barcodeType?: string;
  encodingRule?: string;
  symbology?: string;
  length?: number;
  prefix?: string;
  suffix?: string;
  serialDigits?: number;
  generationMode?: string;
  printTemplate?: string;
  remark?: string;
  createdBy?: string;
  createdById?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedById?: string;
  updatedAt?: string;
}

export const BARCODE_RULE_CATEGORIES: BarcodeRuleCategory[] = [
  { key: "PRODUCT", label: "商品条码" },
  { key: "CARTON", label: "箱码" },
  { key: "PALLET", label: "托盘码" },
  { key: "LOCATION", label: "库位码" },
  { key: "BATCH", label: "批次码" },
  { key: "OTHER", label: "其他条码" },
];

const STORAGE_KEY = "barcode-rule-definitions";

function buildPresetRules(): BarcodeRuleDefinition[] {
  const now = new Date().toISOString();
  const presets: Array<Omit<BarcodeRuleDefinition, "id" | "ruleCode" | "createdAt" | "updatedAt">> = [
    {
      category: "PRODUCT",
      ruleName: "默认商品条码",
      barcodeType: "商品条码(EAN-13)",
      encodingRule: "固定前缀+流水号",
      symbology: "EAN-13",
      length: 13,
      prefix: "69",
      serialDigits: 5,
      generationMode: "系统自动生成",
      remark: "预置",
      createdBy: DEMO_USER.name,
      createdById: DEMO_USER.id,
      updatedBy: DEMO_USER.name,
      updatedById: DEMO_USER.id,
    },
    {
      category: "CARTON",
      ruleName: "默认箱码",
      barcodeType: "箱码(ITF-14)",
      encodingRule: "前缀+日期+流水号",
      symbology: "Code128",
      prefix: "BX",
      serialDigits: 6,
      generationMode: "系统自动生成",
      remark: "预置",
      createdBy: DEMO_USER.name,
      createdById: DEMO_USER.id,
      updatedBy: DEMO_USER.name,
      updatedById: DEMO_USER.id,
    },
    {
      category: "PALLET",
      ruleName: "默认托盘码",
      encodingRule: "前缀+流水号",
      symbology: "Code128",
      prefix: "PL",
      serialDigits: 8,
      generationMode: "系统自动生成",
      remark: "预置",
      createdBy: DEMO_USER.name,
      createdById: DEMO_USER.id,
      updatedBy: DEMO_USER.name,
      updatedById: DEMO_USER.id,
    },
    {
      category: "LOCATION",
      ruleName: "默认库位码",
      encodingRule: "仓库+库区+库位",
      symbology: "Code128",
      prefix: "LC",
      serialDigits: 6,
      generationMode: "系统自动生成",
      remark: "预置",
      createdBy: DEMO_USER.name,
      createdById: DEMO_USER.id,
      updatedBy: DEMO_USER.name,
      updatedById: DEMO_USER.id,
    },
  ];
  const rules: BarcodeRuleDefinition[] = [];
  for (const p of presets) {
    rules.push(
      touchBarcodeRule(undefined, {
        ...p,
        ruleCode: nextBarcodeRuleCode(rules),
      }, true),
    );
  }
  for (const r of rules) {
    r.createdAt = now;
    r.updatedAt = now;
  }
  return rules;
}

export function loadBarcodeRules(): BarcodeRuleDefinition[] {
  try {
    const raw = masterStorageGetItem(STORAGE_KEY);
    const arr = raw ? (JSON.parse(raw) as BarcodeRuleDefinition[]) : [];
    const list = Array.isArray(arr) ? arr : [];
    if (list.length === 0) {
      const presets = buildPresetRules();
      persistBarcodeRules(presets);
      return presets;
    }
    return list;
  } catch {
    return [];
  }
}

export function persistBarcodeRules(rules: BarcodeRuleDefinition[]) {
  masterStorageSetItem(STORAGE_KEY, JSON.stringify(rules));
}

export function nextBarcodeRuleCode(existing: BarcodeRuleDefinition[]): string {
  return nextMasterCode(
    BARCODE_RULE_CODE_PREFIX,
    existing.map((r) => r.ruleCode),
  );
}

export function touchBarcodeRule(
  existing: BarcodeRuleDefinition | undefined,
  patch: Partial<BarcodeRuleDefinition>,
  isNew?: boolean,
): BarcodeRuleDefinition {
  const now = new Date().toISOString();
  const base = existing ?? {
    id: crypto.randomUUID(),
    category: patch.category ?? "PRODUCT",
    ruleCode: patch.ruleCode ?? "",
    ruleName: patch.ruleName ?? "",
    createdBy: DEMO_USER.name,
    createdById: DEMO_USER.id,
    createdAt: now,
  };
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

export function categoryLabel(key: string): string {
  return BARCODE_RULE_CATEGORIES.find((c) => c.key === key)?.label ?? key;
}

export function formatRuleTime(iso?: string) {
  return iso ? new Date(iso).toLocaleString() : "";
}

export const BARCODE_RULE_TABLE_COLUMNS = [
  { title: "规则编码", dataIndex: "ruleCode", width: 100, ellipsis: true },
  { title: "规则名称", dataIndex: "ruleName", width: 120, ellipsis: true },
  { title: "条码类型", dataIndex: "barcodeType", width: 120, ellipsis: true },
  { title: "编码规则", dataIndex: "encodingRule", width: 140, ellipsis: true },
  { title: "码制", dataIndex: "symbology", width: 90, ellipsis: true },
  { title: "前缀", dataIndex: "prefix", width: 72, ellipsis: true },
  { title: "后缀", dataIndex: "suffix", width: 72, ellipsis: true },
  { title: "备注", dataIndex: "remark", width: 100, ellipsis: true },
  { title: "创建人", dataIndex: "createdBy", width: 90, ellipsis: true },
  { title: "创建时间", dataIndex: "createdAt", width: 160, ellipsis: true },
  { title: "修改人", dataIndex: "updatedBy", width: 90, ellipsis: true },
  { title: "修改时间", dataIndex: "updatedAt", width: 160, ellipsis: true },
];
