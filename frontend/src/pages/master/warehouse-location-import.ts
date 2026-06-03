import * as XLSX from "xlsx";

export const LOCATION_IMPORT_HEADERS = ["库位编码"] as const;

export function buildLocationImportTemplateRows(): string[][] {
  return [
    [...LOCATION_IMPORT_HEADERS],
    ["SH-LG-1A-01-01-01"],
    ["SH-LG-1A-01-01-02"],
  ];
}

export function downloadLocationImportTemplateExcel() {
  const rows = buildLocationImportTemplateRows();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [{ wch: 28 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "库位导入模板");
  XLSX.writeFile(wb, "location_import_template.xlsx");
}

export async function parseLocationImportCodes(file: File): Promise<string[]> {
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
  return [...new Set(codes)];
}
