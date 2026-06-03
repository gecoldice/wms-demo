import * as XLSX from "xlsx";
import {
  UNIT_CATEGORIES,
  UNIT_SUB_CATEGORIES,
  detectCsvDelimiter,
  parseDelimitedRow,
  type UnitCategoryKey,
} from "./unit-config-constants";

export const UNIT_IMPORT_HEADERS = [
  "分类",
  "维护类型",
  "单位编码",
  "中文名称",
  "英文名称",
  "单位",
  "备注",
] as const;

export function buildUnitImportTemplateRows(category: UnitCategoryKey): string[][] {
  const catLabel = UNIT_CATEGORIES.find((c) => c.key === category)?.label ?? "";
  const subs = UNIT_SUB_CATEGORIES[category];
  return [
    [...UNIT_IMPORT_HEADERS],
    [catLabel, subs[0]?.label ?? "", "DW00001", "千克", "Kilogram", "kg", "示例备注"],
    [catLabel, subs[1]?.label ?? subs[0]?.label ?? "", "", "米", "Meter", "m", ""],
  ];
}

export function downloadUnitImportTemplateExcel(category: UnitCategoryKey) {
  const rows = buildUnitImportTemplateRows(category);
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [{ wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 20 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "单位导入模板");
  XLSX.writeFile(wb, "unit_import_template.xlsx");
}

export async function parseUnitImportRows(file: File): Promise<string[][]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    if (!sheet) return [];
    const aoa = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, { header: 1, defval: "" });
    return aoa
      .map((row) => row.map((cell) => String(cell ?? "").trim()))
      .filter((row) => row.some((cell) => cell.length > 0));
  }
  const text = await file.text();
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  if (lines.length === 0) return [];
  const delimiter = detectCsvDelimiter(lines[0]);
  return lines.map((line) => parseDelimitedRow(line, delimiter));
}
