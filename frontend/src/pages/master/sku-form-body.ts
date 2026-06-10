import { DG_FIELD_KEYS } from "./sku-ghs-options";
import { normalizeGoodsStatusCode } from "./status-code-resolver";

const EXPIRY_UNIT_VALUES = new Set(["天", "月", "年"]);
const EXPIRY_UNIT_ALIASES: Record<string, string> = {
  d: "天",
  day: "天",
  days: "天",
  日: "天",
  m: "月",
  mo: "月",
  mon: "月",
  month: "月",
  months: "月",
  y: "年",
  yr: "年",
  year: "年",
  years: "年",
};

export function normalizeExpiryUnit(raw: unknown): string | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined;
  const v = String(raw).trim();
  if (EXPIRY_UNIT_VALUES.has(v)) return v;
  const mapped = EXPIRY_UNIT_ALIASES[v.toLowerCase()];
  return mapped ?? (EXPIRY_UNIT_VALUES.has(v) ? v : undefined);
}

export function buildDg(values: Record<string, unknown>) {
  const dg: Record<string, unknown> = {};
  for (const k of DG_FIELD_KEYS) {
    if (values[k] !== undefined && values[k] !== "") dg[k] = values[k];
  }
  return Object.keys(dg).length ? dg : undefined;
}

export function normTagValue(v: unknown): string | undefined {
  if (Array.isArray(v)) return (v[0] as string) || undefined;
  return typeof v === "string" && v.trim() ? v : undefined;
}

export function buildSkuApiBody(v: Record<string, unknown>) {
  const ext = v.extendedAttributes as Record<string, unknown> | undefined;
  const qc = ext?.qcScheme as Record<string, unknown> | undefined;
  const extendedAttributes = {
    ...(ext ?? {}),
    widthUnit: v.widthUnit ?? v.lengthUnit,
    heightUnit: v.heightUnit ?? v.lengthUnit,
    qcScheme: qc
      ? {
          ...qc,
          inspectionItems: Array.isArray(qc.inspectionItems)
            ? (qc.inspectionItems as string[]).join("，")
            : qc.inspectionItems,
        }
      : ext?.qcScheme,
  };
  return {
    ownerId: v.ownerId,
    materialNo: v.materialNo,
    companyMaterialNo: (v.companyMaterialNo as string) || (v.materialNo as string),
    mnemonicCode: v.mnemonicCode,
    cargoCategory: v.cargoCategory,
    barcode: v.barcode ?? v.materialNo,
    nameCn: v.nameCn,
    nameEn: v.nameEn,
    subtitle: v.subtitle,
    spec: v.spec,
    brand: v.brand,
    goodsStatus: normalizeGoodsStatusCode(v.goodsStatus as string) || undefined,
    imageUrl: v.imageUrl,
    categoryLevel1: normTagValue(v.categoryLevel1),
    categoryLevel2: normTagValue(v.categoryLevel2),
    categoryLevel3: normTagValue(v.categoryLevel3),
    unit: v.unit ?? "件",
    cargoTypeCode: v.cargoTypeCode ?? "G",
    packagingTypeCode: (() => {
      const code = v.packagingTypeCode;
      return typeof code === "string" && code.trim() ? code.trim() : undefined;
    })(),
    isChemical: v.isChemical ?? false,
    isDangerousGoods: v.isDangerousGoods,
    skuStatus: v.skuStatus ?? "DRAFT",
    batchManaged: v.batchManaged ?? false,
    serialManaged: v.serialManaged ?? false,
    fifoManaged: v.fifoManaged ?? false,
    temperatureManaged: v.temperatureManaged ?? false,
    tempMin: v.tempMin,
    tempMax: v.tempMax,
    tempUnit: v.tempUnit,
    expiryManaged: v.expiryManaged ?? false,
    expiryUnit: normalizeExpiryUnit(v.expiryUnit) ?? "天",
    warningDays: v.warningDays,
    safetyStock: v.safetyStock,
    safetyStockUnit: v.safetyStockUnit,
    pickPriority: v.pickPriority,
    putawayPriority: v.putawayPriority,
    forbiddenZones: v.forbiddenZones,
    humidityMin: v.humidityMin,
    humidityMax: v.humidityMax,
    isFragile: v.isFragile,
    isValuable: v.isValuable,
    isColdChain: v.isColdChain,
    stackingRequirement: v.stackingRequirement,
    weightUnit: v.weightUnit,
    volumeUnit: v.volumeUnit,
    lengthUnit: v.lengthUnit,
    baseWeight: v.baseWeight,
    baseVolume: v.baseVolume,
    length: v.length,
    width: v.width,
    height: v.height,
    netWeight: v.netWeight,
    grossWeight: v.grossWeight,
    packagingSpec: v.packagingSpec,
    cartonSpec: v.cartonSpec,
    palletStandard: v.palletStandard,
    dimensions: v.dimensions,
    model: v.model,
    style: v.style,
    color: v.color,
    material: v.material,
    maxStock: v.maxStock,
    minStock: v.minStock,
    maxStockUnit: v.maxStockUnit,
    minStockUnit: v.minStockUnit,
    costPrice: v.costPrice,
    salePrice: v.salePrice,
    taxRate: v.taxRate,
    costMethod: v.costMethod,
    companyEntity: v.companyEntity,
    remark: v.remark,
    storageType: v.storageType,
    temperatureControlType: v.temperatureControlType ?? v.storageType,
    shelfLifeDays: v.shelfLifeDays,
    extendedAttributes,
    dgAttributes: buildDg(v),
    packLevels: normalizePackLevels(v.packLevels),
  };
}

function normalizePackLevels(raw: unknown) {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter((l) => l && typeof l === "object")
    .map((l) => {
      const row = l as Record<string, unknown>;
      return {
        level: Number(row.level),
        unitCode: String(row.unitCode ?? "").trim().toUpperCase(),
        eaRatio: Number(row.eaRatio),
        barcode: row.barcode ? String(row.barcode).trim() : undefined,
        length: row.length != null ? Number(row.length) : undefined,
        width: row.width != null ? Number(row.width) : undefined,
        height: row.height != null ? Number(row.height) : undefined,
        netWeight: row.netWeight != null ? Number(row.netWeight) : undefined,
        grossWeight: row.grossWeight != null ? Number(row.grossWeight) : undefined,
      };
    })
    .filter((l) => l.unitCode && l.eaRatio > 0);
}
