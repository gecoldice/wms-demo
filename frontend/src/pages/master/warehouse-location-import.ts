import * as XLSX from "xlsx";
import { downloadExcelTemplate } from "../../utils/excel-template";
import { buildFullLocationCode, normalizeCompactLocationCode } from "./warehouse-location-utils";

export const LOCATION_IMPORT_HEADERS = ["库位"] as const;

export function buildLocationImportTemplateRows(): string[][] {
  return [
    [...LOCATION_IMPORT_HEADERS],
    ["1A010101"],
    ["1A010102"],
  ];
}

export function downloadLocationImportTemplateExcel() {
  downloadExcelTemplate(
    "location_import_template.xlsx",
    "库位导入模板",
    buildLocationImportTemplateRows(),
    [16],
  );
}

export function normalizeImportLocationCodes(
  rawCodes: string[],
  ctx?: { regionCode?: string; warehouseCode?: string },
): string[] {
  return [...new Set(
    rawCodes.map((raw) => {
      const normalized = normalizeCompactLocationCode(raw);
      if (ctx?.regionCode && ctx?.warehouseCode) {
        return buildFullLocationCode(ctx.regionCode, ctx.warehouseCode, normalized);
      }
      return normalized;
    }),
  )].filter(Boolean);
}

export async function parseLocationImportCodes(
  file: File,
  ctx?: { regionCode?: string; warehouseCode?: string },
): Promise<string[]> {
  const name = file.name.toLowerCase();
  let rows: string[][] = [];
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    if (!sheet) return [];
    const aoa = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, { header: 1, defval: "" });
    rows = aoa.map((row) => row.map((cell) => String(cell ?? "").trim()));
  } else {
    const text = await file.text();
    rows = text
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .filter((l) => l.trim())
      .map((line) => line.split(",").map((c) => c.trim().replace(/^"|"$/g, "")));
  }
  if (rows.length === 0) return [];
  const header = rows[0][0]?.replace(/\s/g, "");
  const start = header === "库位编码" || header === "库位" ? 1 : 0;
  const codes: string[] = [];
  for (let i = start; i < rows.length; i++) {
    const code = (rows[i][0] ?? "").trim();
    if (code) codes.push(code);
  }
  return normalizeImportLocationCodes(codes, ctx);
}
