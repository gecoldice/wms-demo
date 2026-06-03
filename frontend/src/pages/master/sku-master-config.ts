import { useEffect, useState } from "react";
import { masterApi } from "./api";
import {
  BASE_UNITS,
  EXPIRY_UNITS,
  LENGTH_UNITS,
  STOCK_UNITS,
  VOLUME_UNITS,
  WEIGHT_UNITS,
} from "./sku-ghs-options";

export interface SkuMasterOptions {
  brands?: string[];
  materialCategoryLevel1?: string[];
  materialCategoryLevel2?: string[];
  materialCategoryLevel3?: string[];
  weightUnits?: string[];
  volumeUnits?: string[];
  lengthUnits?: string[];
  baseUnits?: string[];
  stockUnits?: string[];
  expiryUnits?: string[];
  unitTypes?: string[];
  packagingTypes?: string[];
  packagingMaterials?: string[];
  sealingRequirements?: string[];
  stackingStandards?: string[];
  barcodeTypes?: string[];
  symbologies?: string[];
  barcodeGenerationModes?: string[];
  batchAttributeTypes?: string[];
  qcTypes?: string[];
  samplingMethods?: string[];
  inspectionStandards?: string[];
  inspectionItems?: string[];
  qcFailProcesses?: string[];
  rejectLevels?: string[];
  costAccountingMethods?: string[];
  companyEntities?: string[];
  goodsStatusOptions?: string[];
  priorityLevels?: number[];
}

const FALLBACK: SkuMasterOptions = {
  brands: ["无品牌"],
  materialCategoryLevel1: [],
  materialCategoryLevel2: [],
  materialCategoryLevel3: [],
  weightUnits: WEIGHT_UNITS,
  volumeUnits: VOLUME_UNITS,
  lengthUnits: LENGTH_UNITS,
  baseUnits: BASE_UNITS,
  stockUnits: STOCK_UNITS,
  expiryUnits: EXPIRY_UNITS,
  unitTypes: ["主单位", "辅助单位", "包装单位"],
  packagingTypes: ["内盒", "外箱", "托盘"],
  packagingMaterials: ["纸箱", "塑料"],
  sealingRequirements: ["胶带封箱"],
  stackingStandards: ["堆码≤3层"],
  barcodeTypes: ["商品条码(EAN-13)", "箱码(ITF-14)"],
  symbologies: ["EAN-13", "Code128"],
  barcodeGenerationModes: ["系统自动生成", "手工录入"],
  batchAttributeTypes: ["生产批次", "生产日期", "有效期"],
  qcTypes: ["来料收货质检", "抽检"],
  samplingMethods: ["随机抽样"],
  inspectionStandards: ["GB国标"],
  inspectionItems: ["外观检验", "包装检验"],
  qcFailProcesses: ["退货", "报废"],
  rejectLevels: ["轻微", "一般", "严重"],
  costAccountingMethods: ["加权平均", "先进先出"],
  companyEntities: ["总公司"],
  priorityLevels: [1, 2, 3, 4, 5],
};

export function useSkuMasterOptions() {
  const [options, setOptions] = useState<SkuMasterOptions>(FALLBACK);
  useEffect(() => {
    masterApi.getSkuMasterOptions()
      .then((res) => setOptions({ ...FALLBACK, ...res.data }))
      .catch(() => setOptions(FALLBACK));
  }, []);
  return options;
}

export function opts(items?: string[]) {
  return (items ?? []).map((v) => ({ value: v, label: v }));
}

export function numOpts(items?: number[]) {
  return (items ?? []).map((v) => ({ value: v, label: String(v) }));
}
