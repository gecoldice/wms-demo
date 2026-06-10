import * as XLSX from "xlsx";
import {
  SKU_IMPORT_COLUMNS,
  buildSkuImportHintRows,
  buildSkuImportSampleRow,
} from "./sku-import-config";

export function buildSkuImportTemplateRows(): string[][] {
  return [SKU_IMPORT_COLUMNS.map((c) => c.header), buildSkuImportSampleRow()];
}

export function downloadSkuImportTemplateExcel() {
  const wb = XLSX.utils.book_new();
  const dataRows = buildSkuImportTemplateRows();
  const ws = XLSX.utils.aoa_to_sheet(dataRows);
  ws["!cols"] = SKU_IMPORT_COLUMNS.map(() => ({ wch: 14 }));
  XLSX.utils.book_append_sheet(wb, ws, "SKU导入模板");

  const hintWs = XLSX.utils.aoa_to_sheet(buildSkuImportHintRows());
  hintWs["!cols"] = [{ wch: 22 }, { wch: 28 }, { wch: 8 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, hintWs, "填写说明");

  XLSX.writeFile(wb, "sku_import_template.xlsx");
}

/** @deprecated use downloadSkuImportTemplateExcel */
export const downloadSkuImportTemplateCsv = downloadSkuImportTemplateExcel;
