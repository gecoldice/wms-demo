import type { Owner } from "./api";
import { SKU_IMPORT_COLUMNS, type SkuImportColumn } from "./sku-import-config";
import { buildSkuApiBody, normalizeExpiryUnit } from "./sku-form-body";
import { readSpreadsheetRows } from "../../utils/excel-template";

const TRUTHY = new Set(["y", "yes", "true", "1", "是"]);

function parseBool(raw: string): boolean | undefined {
  const v = raw.trim();
  if (!v) return undefined;
  return TRUTHY.has(v.toLowerCase());
}

function parseNumber(raw: string): number | undefined {
  const v = raw.trim();
  if (!v) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function setByPath(obj: Record<string, unknown>, path: string, value: unknown) {
  if (value === undefined || value === "") return;
  const parts = path.split(".");
  let cur: Record<string, unknown> = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    const next = cur[p];
    if (next === undefined || typeof next !== "object" || next === null) {
      cur[p] = {};
    }
    cur = cur[p] as Record<string, unknown>;
  }
  cur[parts[parts.length - 1]] = value;
}

function parseCell(column: SkuImportColumn, raw: string): unknown {
  if (column.type === "boolean") return parseBool(raw) ?? false;
  if (column.type === "number") return parseNumber(raw);
  const v = raw.trim();
  if (!v) return undefined;
  if (column.path === "extendedAttributes.qcScheme.inspectionItems") {
    return v.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
  }
  return v;
}

function resolveOwnerId(code: string, owners: Owner[]): string | undefined {
  const c = code.trim();
  if (!c) return undefined;
  return owners.find((o) => o.code === c || `${o.code} ${o.name}` === c || o.name === c)?.id;
}

const PACK_LEVEL_SPECS = [
  { level: 1, key: "ea", defaultUnit: "EA", defaultRatio: 1 },
  { level: 2, key: "box", defaultUnit: "BOX" },
  { level: 3, key: "pallet", defaultUnit: "PALLET" },
] as const;

function assemblePackLevels(form: Record<string, unknown>) {
  const levels: Record<string, unknown>[] = [];
  for (const spec of PACK_LEVEL_SPECS) {
    const prefix = `_pack.${spec.key}`;
    const unitCode = form[`${prefix}.unitCode`];
    const eaRatio = form[`${prefix}.eaRatio`];
    const barcode = form[`${prefix}.barcode`];
    const length = form[`${prefix}.length`];
    const width = form[`${prefix}.width`];
    const height = form[`${prefix}.height`];
    const netWeight = form[`${prefix}.netWeight`];
    const grossWeight = form[`${prefix}.grossWeight`];
    const hasData =
      unitCode !== undefined ||
      eaRatio !== undefined ||
      barcode !== undefined ||
      length !== undefined ||
      width !== undefined ||
      height !== undefined ||
      netWeight !== undefined ||
      grossWeight !== undefined;
    if (!hasData && spec.level > 1) continue;
    if (!hasData && spec.level === 1) {
      levels.push({
        level: 1,
        unitCode: spec.defaultUnit,
        eaRatio: spec.defaultRatio,
        barcode: form.barcode ?? form.materialNo,
      });
      continue;
    }
    levels.push({
      level: spec.level,
      unitCode: String(unitCode ?? spec.defaultUnit).trim().toUpperCase(),
      eaRatio: Number(eaRatio ?? (spec.level === 1 ? spec.defaultRatio : undefined)),
      barcode: barcode ?? (spec.level === 1 ? form.barcode : undefined),
      length: length != null ? Number(length) : undefined,
      width: width != null ? Number(width) : undefined,
      height: height != null ? Number(height) : undefined,
      netWeight: netWeight != null ? Number(netWeight) : undefined,
      grossWeight: grossWeight != null ? Number(grossWeight) : undefined,
    });
    for (const suffix of [
      "unitCode",
      "eaRatio",
      "barcode",
      "length",
      "width",
      "height",
      "netWeight",
      "grossWeight",
    ]) {
      delete form[`${prefix}.${suffix}`];
    }
  }
  const valid = levels.filter(
    (l) => typeof l.unitCode === "string" && l.unitCode && Number(l.eaRatio) > 0,
  );
  if (valid.length) form.packLevels = valid;
}

function rowToFormValues(cells: string[], owners: Owner[]): { form: Record<string, unknown>; error?: string } {
  const form: Record<string, unknown> = {};
  let ownerCode = "";

  SKU_IMPORT_COLUMNS.forEach((col, i) => {
    const raw = (cells[i] ?? "").trim();
    if (col.path === "_ownerCode") {
      ownerCode = raw;
      return;
    }
    const val = parseCell(col, raw);
    if (val !== undefined) setByPath(form, col.path, val);
  });

  if (!ownerCode) {
    return { form, error: "缺少客户/货主编码" };
  }
  const ownerId = resolveOwnerId(ownerCode, owners);
  if (!ownerId) {
    return { form, error: `未找到货主「${ownerCode}」` };
  }
  form.ownerId = ownerId;

  const materialNo = String(form.materialNo ?? "").trim();
  const nameCn = String(form.nameCn ?? "").trim();
  const nameEn = String(form.nameEn ?? "").trim();
  if (!materialNo || !nameCn || !nameEn) {
    return { form, error: "SKU No.、中文品名、英文品名为必填" };
  }

  if (!form.barcode) form.barcode = materialNo;
  if (!form.unit) form.unit = "件";
  if (!form.cargoTypeCode) form.cargoTypeCode = "G";
  if (form.expiryUnit !== undefined) {
    form.expiryUnit = normalizeExpiryUnit(form.expiryUnit) ?? "天";
  }

  assemblePackLevels(form);

  return { form };
}

export interface SkuImportResult {
  bodies: Record<string, unknown>[];
  errors: string[];
}

export async function parseSkuImportFile(file: File, owners: Owner[]): Promise<SkuImportResult> {
  const rows = await readSpreadsheetRows(file);
  if (rows.length < 2) {
    return { bodies: [], errors: ["Excel 无有效数据行"] };
  }

  const headerRow = rows[0].map((h) => h.replace(/\s/g, ""));
  const expectedHeader = SKU_IMPORT_COLUMNS.map((c) => c.header.replace(/\s/g, ""));
  const headerMatch =
    headerRow.length >= 4 &&
    headerRow[0] === expectedHeader[0] &&
    headerRow[1] === expectedHeader[1];

  const dataRows = headerMatch ? rows.slice(1) : rows;
  const bodies: Record<string, unknown>[] = [];
  const errors: string[] = [];

  dataRows.forEach((cells, idx) => {
    if (!cells.some((c) => c.trim())) return;
    const lineNo = headerMatch ? idx + 2 : idx + 1;
    const { form, error } = rowToFormValues(cells, owners);
    if (error) {
      errors.push(`第 ${lineNo} 行：${error}`);
      return;
    }
    bodies.push(buildSkuApiBody(form));
  });

  return { bodies, errors };
}
