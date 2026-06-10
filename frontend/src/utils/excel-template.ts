import * as XLSX from "xlsx";

export function downloadExcelTemplate(
  filename: string,
  sheetName: string,
  rows: (string | number)[][],
  colWidths?: number[],
) {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  if (colWidths?.length) {
    ws["!cols"] = colWidths.map((wch) => ({ wch }));
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const outName = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, outName);
}

export async function readSpreadsheetRows(file: File): Promise<string[][]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    if (!sheet) return [];
    const aoa = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, { header: 1, defval: "" });
    return aoa.map((row) => row.map((cell) => String(cell ?? "").trim())).filter((row) => row.some(Boolean));
  }
  const text = (await file.text()).replace(/^\uFEFF/, "");
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((line) =>
      (line.match(/("([^"]|"")*"|[^,]+)/g) ?? [line]).map((c) =>
        c.replace(/^"|"$/g, "").replace(/""/g, '"').trim(),
      ),
    );
}
