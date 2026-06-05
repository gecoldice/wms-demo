/** 计费项目目录预置数据（源自《11 计费体系方案.md》） */

export const BILLING_CATEGORIES = [
  { key: 'LOADING', label: '装卸进出仓' },
  { key: 'STORAGE', label: '存储费用' },
  { key: 'OUTBOUND', label: '出库操作' },
  { key: 'LABOR', label: '人工服务' },
  { key: 'ORDER_MGMT', label: '订单管理及系统' },
  { key: 'VALUE_ADD', label: '增值服务' },
  { key: 'TRANSPORT', label: '运输配送' },
  { key: 'OTHER', label: '其他费用' },
] as const;

export const CARGO_CLASSES = [
  '普货',
  '高危',
  '甲类',
  '乙类',
  '丙危',
  '丙一',
  '丙二',
] as const;

export type CargoClass = (typeof CARGO_CLASSES)[number];

export const TEMP_ZONE_COEFF: Record<string, number> = {
  常温: 1.0,
  恒温: 1.2,
  冷藏: 1.3,
  冷冻: 1.5,
};

export const CHEMICAL_CARGO_CODES = new Set(['H', 'J', 'Y', 'B', 'N', 'G', 'P', '9']);

export interface FeeCatalogSeed {
  code: string;
  name: string;
  category: string;
  billingUnit: string;
  serviceItem?: string;
  triggerEvent?: string;
  dataSource?: string;
  formulaType?: string;
  isChemicalOnly?: boolean;
  defaultCost?: number;
  defaultQuote?: number;
  sortOrder?: number;
}

export const FEE_CATALOG_SEEDS: FeeCatalogSeed[] = [
  // 装卸进出仓 - 通用
  { code: 'FEE_IN_PALLET', name: '进仓费', category: 'LOADING', billingUnit: '托', triggerEvent: '入库完成', dataSource: '入库单', defaultCost: 12, defaultQuote: 12, sortOrder: 10 },
  { code: 'FEE_IN_CARTON', name: '进仓费', category: 'LOADING', billingUnit: '箱', triggerEvent: '入库完成', dataSource: '入库单', defaultCost: 1, defaultQuote: 1, sortOrder: 11 },
  { code: 'FEE_IN_PIECE', name: '进仓费', category: 'LOADING', billingUnit: '件', triggerEvent: '入库完成', dataSource: '入库单', defaultCost: 0.5, defaultQuote: 0.5, sortOrder: 12 },
  { code: 'FEE_IN_CBM', name: '进仓费', category: 'LOADING', billingUnit: '立方', triggerEvent: '入库完成', dataSource: '入库单', defaultCost: 15, defaultQuote: 15, sortOrder: 13 },
  { code: 'FEE_IN_TON', name: '进仓费', category: 'LOADING', billingUnit: '吨', triggerEvent: '入库完成', dataSource: '入库单', defaultCost: 20, defaultQuote: 20, sortOrder: 14 },
  { code: 'FEE_OUT_PALLET', name: '出仓费', category: 'LOADING', billingUnit: '托', triggerEvent: '出库完成', dataSource: '出库单', defaultCost: 12, defaultQuote: 12, sortOrder: 20 },
  { code: 'FEE_OUT_CARTON', name: '出仓费', category: 'LOADING', billingUnit: '箱', triggerEvent: '出库完成', dataSource: '出库单', defaultCost: 1, defaultQuote: 1, sortOrder: 21 },
  { code: 'FEE_OUT_PIECE', name: '出仓费', category: 'LOADING', billingUnit: '件', triggerEvent: '出库完成', dataSource: '出库单', defaultCost: 0.5, defaultQuote: 0.5, sortOrder: 22 },
  { code: 'FEE_OUT_CBM', name: '出仓费', category: 'LOADING', billingUnit: '立方', triggerEvent: '出库完成', dataSource: '出库单', defaultCost: 15, defaultQuote: 15, sortOrder: 23 },
  { code: 'FEE_UNLOAD', name: '卸货费', category: 'LOADING', billingUnit: '托', triggerEvent: '入库完成', dataSource: '入库单', defaultCost: 8, defaultQuote: 8, sortOrder: 30 },
  { code: 'FEE_LOAD', name: '装车费', category: 'LOADING', billingUnit: '托', triggerEvent: '出库完成', dataSource: '出库单', defaultCost: 8, defaultQuote: 8, sortOrder: 31 },
  // 化工专属
  { code: 'FEE_CHEM_IN_PALLET', name: '进（出）仓费', category: 'LOADING', billingUnit: '托', triggerEvent: '作业完成', dataSource: '入库/出库单', formulaType: 'UNIT_TIMES_QTY_COEFF', isChemicalOnly: true, defaultCost: 30, defaultQuote: 30, sortOrder: 40 },
  { code: 'FEE_CHEM_IN_TON', name: '进（出）仓费', category: 'LOADING', billingUnit: '吨', triggerEvent: '作业完成', dataSource: '入库/出库单', formulaType: 'UNIT_TIMES_QTY_COEFF', isChemicalOnly: true, defaultCost: 30, defaultQuote: 30, sortOrder: 41 },
  { code: 'FEE_CHEM_IN_LINE', name: '进（出）仓费', category: 'LOADING', billingUnit: '订单行', triggerEvent: '作业完成', dataSource: '入库/出库单', formulaType: 'UNIT_TIMES_QTY_COEFF', isChemicalOnly: true, defaultCost: 30, defaultQuote: 30, sortOrder: 42 },
  // 存储
  { code: 'FEE_STORE_PALLET', name: '托盘存储费', category: 'STORAGE', billingUnit: '托/天', triggerEvent: '每日定时', dataSource: '库存快照', defaultCost: 2, defaultQuote: 2, sortOrder: 50 },
  { code: 'FEE_STORE_CARTON', name: '箱存储费', category: 'STORAGE', billingUnit: '箱/天', triggerEvent: '每日定时', dataSource: '库存快照', defaultCost: 0.1, defaultQuote: 0.1, sortOrder: 51 },
  { code: 'FEE_STORE_SQM', name: '平方米存储费', category: 'STORAGE', billingUnit: '㎡/天', triggerEvent: '每日定时', dataSource: '库存快照', defaultCost: 1.5, defaultQuote: 1.5, sortOrder: 52 },
  { code: 'FEE_STORE_CBM', name: '立方米存储费', category: 'STORAGE', billingUnit: 'm³/天', triggerEvent: '每日定时', dataSource: '库存快照', defaultCost: 1, defaultQuote: 1, sortOrder: 53 },
  { code: 'FEE_CHEM_STORE', name: '仓储费', category: 'STORAGE', billingUnit: '托/天', serviceItem: '流量', triggerEvent: '每日定时', dataSource: '库存快照', formulaType: 'UNIT_TIMES_QTY_COEFF', isChemicalOnly: true, defaultCost: 7, defaultQuote: 7, sortOrder: 60 },
  { code: 'FEE_AGING_30', name: '超库龄附加费', category: 'STORAGE', billingUnit: '%', serviceItem: '30-60天', triggerEvent: '每日定时', dataSource: '库龄数据', formulaType: 'SURCHARGE_RATE', defaultCost: 0.2, defaultQuote: 0.2, sortOrder: 55 },
  { code: 'FEE_AGING_60', name: '超库龄附加费', category: 'STORAGE', billingUnit: '%', serviceItem: '60-90天', triggerEvent: '每日定时', dataSource: '库龄数据', formulaType: 'SURCHARGE_RATE', defaultCost: 0.5, defaultQuote: 0.5, sortOrder: 56 },
  { code: 'FEE_AGING_90', name: '超库龄附加费', category: 'STORAGE', billingUnit: '%', serviceItem: '90天以上', triggerEvent: '每日定时', dataSource: '库龄数据', formulaType: 'SURCHARGE_RATE', defaultCost: 1.0, defaultQuote: 1.0, sortOrder: 57 },
  { code: 'FEE_UNPACK_20', name: '拆箱费', category: 'LOADING', billingUnit: "20'", serviceItem: '拆箱', triggerEvent: '拆装箱完成', dataSource: '托单/车辆登记', defaultCost: 200, defaultQuote: 200, sortOrder: 35 },
  { code: 'FEE_UNPACK_40', name: '拆箱费', category: 'LOADING', billingUnit: "40'", serviceItem: '拆箱', triggerEvent: '拆装箱完成', dataSource: '托单/车辆登记', defaultCost: 350, defaultQuote: 350, sortOrder: 36 },
  { code: 'FEE_PACK_CNTR_20', name: '装箱费', category: 'LOADING', billingUnit: "20'", serviceItem: '装箱', triggerEvent: '拆装箱完成', dataSource: '托单/车辆登记', defaultCost: 200, defaultQuote: 200, sortOrder: 37 },
  { code: 'FEE_PACK_CNTR_40', name: '装箱费', category: 'LOADING', billingUnit: "40'", serviceItem: '装箱', triggerEvent: '拆装箱完成', dataSource: '托单/车辆登记', defaultCost: 350, defaultQuote: 350, sortOrder: 38 },
  // 出库操作
  { code: 'FEE_PICK_TIER', name: '拣货费', category: 'OUTBOUND', billingUnit: '单', serviceItem: '阶梯计费', triggerEvent: '拣货完成', dataSource: '拣货记录', formulaType: 'TIERED', defaultCost: 2, defaultQuote: 2, sortOrder: 68 },
  { code: 'FEE_PICK_LINE', name: '拣货费', category: 'OUTBOUND', billingUnit: '行', triggerEvent: '拣货完成', dataSource: '拣货记录', defaultCost: 1, defaultQuote: 1, sortOrder: 70 },
  { code: 'FEE_PICK_PIECE', name: '拣货费', category: 'OUTBOUND', billingUnit: '件', triggerEvent: '拣货完成', dataSource: '拣货记录', defaultCost: 0.5, defaultQuote: 0.5, sortOrder: 71 },
  { code: 'FEE_PACK_ORDER', name: '打包费', category: 'OUTBOUND', billingUnit: '单', triggerEvent: '打包完成', dataSource: '打包记录', defaultCost: 2, defaultQuote: 2, sortOrder: 72 },
  { code: 'FEE_OUT_OP', name: '出库操作费', category: 'OUTBOUND', billingUnit: '单', triggerEvent: '出库单审核', dataSource: '出库单', defaultCost: 3, defaultQuote: 3, sortOrder: 73 },
  { code: 'FEE_LABEL_PRINT', name: '面单打印费', category: 'OUTBOUND', billingUnit: '张', triggerEvent: '打印完成', dataSource: '出库单', defaultCost: 0.3, defaultQuote: 0.3, sortOrder: 74 },
  // 人工服务
  { code: 'FEE_LABOR', name: '力资费', category: 'LABOR', billingUnit: '吨/立方/托', triggerEvent: '审核完成', dataSource: '增值服务单', defaultCost: 18, defaultQuote: 18, sortOrder: 80 },
  { code: 'FEE_SORT', name: '理货费', category: 'LABOR', billingUnit: '吨/立方/托', triggerEvent: '审核完成', dataSource: '增值服务单', defaultCost: 12, defaultQuote: 12, sortOrder: 81 },
  { code: 'FEE_OVERTIME', name: '加班费', category: 'LABOR', billingUnit: '人/小时', triggerEvent: '审核完成', dataSource: '加班记录', defaultCost: 35, defaultQuote: 35, sortOrder: 82 },
  { code: 'FEE_LABEL', name: '贴标费', category: 'LABOR', billingUnit: '张', triggerEvent: '任务完成', dataSource: '增值服务单', defaultCost: 0.5, defaultQuote: 0.5, sortOrder: 83 },
  // 订单管理
  { code: 'FEE_ORDER_MGMT', name: '订单管理费', category: 'ORDER_MGMT', billingUnit: '票', triggerEvent: '订单创建', dataSource: '订单', defaultCost: 20, defaultQuote: 20, sortOrder: 90 },
  { code: 'FEE_SYS_USE', name: '系统使用费', category: 'ORDER_MGMT', billingUnit: '月', triggerEvent: '每月1日', dataSource: '合同', formulaType: 'FIXED_MONTHLY', defaultCost: 1500, defaultQuote: 1500, sortOrder: 91 },
  // 增值服务
  { code: 'FEE_PALLETIZE', name: '打托费', category: 'VALUE_ADD', billingUnit: '托', serviceItem: '标准打托', triggerEvent: '任务完成', dataSource: '增值服务单', defaultCost: 20, defaultQuote: 20, sortOrder: 100 },
  { code: 'FEE_PALLET_DM', name: '打托费', category: 'VALUE_ADD', billingUnit: '托', serviceItem: '单免打托', triggerEvent: '任务完成', dataSource: '增值服务单', isChemicalOnly: true, defaultCost: 135, defaultQuote: 135, sortOrder: 101 },
  { code: 'FEE_PALLET_SM', name: '打托费', category: 'VALUE_ADD', billingUnit: '托', serviceItem: '双免打托', triggerEvent: '任务完成', dataSource: '增值服务单', isChemicalOnly: true, defaultCost: 145, defaultQuote: 145, sortOrder: 102 },
  { code: 'FEE_PALLET_GUARD', name: '打托费', category: 'VALUE_ADD', billingUnit: '托', serviceItem: '护角打托', triggerEvent: '任务完成', dataSource: '增值服务单', isChemicalOnly: true, defaultCost: 75, defaultQuote: 75, sortOrder: 103 },
  { code: 'FEE_WRAP', name: '缠膜费', category: 'VALUE_ADD', billingUnit: '托', serviceItem: '缠膜', triggerEvent: '任务完成', dataSource: '增值服务单', defaultCost: 8, defaultQuote: 8, sortOrder: 104 },
  { code: 'FEE_PHOTO', name: '拍照费', category: 'VALUE_ADD', billingUnit: '张', serviceItem: '拍照', triggerEvent: '任务完成', dataSource: '增值服务单', defaultCost: 3, defaultQuote: 3, sortOrder: 105 },
  { code: 'FEE_QC', name: '质检费', category: 'VALUE_ADD', billingUnit: '件', serviceItem: '质检', triggerEvent: '质检完成', dataSource: '质检记录', defaultCost: 1, defaultQuote: 1, sortOrder: 106 },
  { code: 'FEE_SAMPLE', name: '取样费', category: 'VALUE_ADD', billingUnit: '件', serviceItem: '取样', triggerEvent: '任务完成', dataSource: '增值服务单', isChemicalOnly: true, defaultCost: 200, defaultQuote: 200, sortOrder: 107 },
  { code: 'FEE_NITROGEN', name: '充氮费', category: 'VALUE_ADD', billingUnit: '件', serviceItem: '充氮', triggerEvent: '任务完成', dataSource: '增值服务单', isChemicalOnly: true, defaultCost: 300, defaultQuote: 300, sortOrder: 108 },
  { code: 'FEE_DG_LABEL', name: '标签费', category: 'VALUE_ADD', billingUnit: '张', serviceItem: '货物危标', triggerEvent: '任务完成', dataSource: '增值服务单', isChemicalOnly: true, defaultCost: 1, defaultQuote: 1, sortOrder: 109 },
  { code: 'FEE_RETURN', name: '退货处理费', category: 'VALUE_ADD', billingUnit: '单', serviceItem: '退货入库', triggerEvent: '退货完成', dataSource: '退货单', defaultCost: 10, defaultQuote: 10, sortOrder: 110 },
  { code: 'FEE_REINFORCE', name: '加固费', category: 'VALUE_ADD', billingUnit: 'TEU', serviceItem: '紧固带加固', triggerEvent: '任务完成', dataSource: '增值服务单', isChemicalOnly: true, defaultCost: 100, defaultQuote: 100, sortOrder: 111 },
  // 运输
  { code: 'FEE_LAST_MILE', name: '最后一公里', category: 'TRANSPORT', billingUnit: '单', triggerEvent: '配送完成', dataSource: '配送单', defaultCost: 10, defaultQuote: 10, sortOrder: 110 },
];

/** 计费单位 → 单位配置目录映射（缺失时自动创建） */
export const BILLING_UNIT_PRESETS: Array<{
  billingUnit: string;
  unitCode: string;
  unitSymbol: string;
  nameCn: string;
  subCategory: string;
}> = [
  { billingUnit: '托', unitCode: 'DW_BILL_PLT', unitSymbol: '托', nameCn: '托(计费)', subCategory: 'QTY_BILL' },
  { billingUnit: '箱', unitCode: 'DW_BILL_CTN', unitSymbol: '箱', nameCn: '箱(计费)', subCategory: 'QTY_BILL' },
  { billingUnit: '件', unitCode: 'DW_BILL_PCS', unitSymbol: '件', nameCn: '件(计费)', subCategory: 'QTY_BILL' },
  { billingUnit: '立方', unitCode: 'DW_BILL_CBM', unitSymbol: 'm³', nameCn: '立方(计费)', subCategory: 'VOLUME_BILL' },
  { billingUnit: '吨', unitCode: 'DW_BILL_TON', unitSymbol: 't', nameCn: '吨(计费)', subCategory: 'WEIGHT_BILL' },
  { billingUnit: '订单行', unitCode: 'DW_BILL_LINE', unitSymbol: '行', nameCn: '订单行(计费)', subCategory: 'QTY_BILL' },
  { billingUnit: '托/天', unitCode: 'DW_BILL_PLT_D', unitSymbol: '托/天', nameCn: '托/天(计费)', subCategory: 'TIME_BILL' },
  { billingUnit: '箱/天', unitCode: 'DW_BILL_CTN_D', unitSymbol: '箱/天', nameCn: '箱/天(计费)', subCategory: 'TIME_BILL' },
  { billingUnit: '㎡/天', unitCode: 'DW_BILL_SQM_D', unitSymbol: '㎡/天', nameCn: '平方米/天(计费)', subCategory: 'AREA_BILL' },
  { billingUnit: 'm³/天', unitCode: 'DW_BILL_CBM_D', unitSymbol: 'm³/天', nameCn: '立方米/天(计费)', subCategory: 'VOLUME_BILL' },
  { billingUnit: '行', unitCode: 'DW_BILL_PICK_L', unitSymbol: '行', nameCn: '行(计费)', subCategory: 'QTY_BILL' },
  { billingUnit: '单', unitCode: 'DW_BILL_ORD', unitSymbol: '单', nameCn: '单(计费)', subCategory: 'QTY_BILL' },
  { billingUnit: '张', unitCode: 'DW_BILL_SHT', unitSymbol: '张', nameCn: '张(计费)', subCategory: 'QTY_BILL' },
  { billingUnit: '票', unitCode: 'DW_BILL_TKT', unitSymbol: '票', nameCn: '票(计费)', subCategory: 'QTY_BILL' },
  { billingUnit: '月', unitCode: 'DW_BILL_MO', unitSymbol: '月', nameCn: '月(计费)', subCategory: 'TIME_BILL' },
  { billingUnit: '人/小时', unitCode: 'DW_BILL_HR', unitSymbol: '人/小时', nameCn: '人/小时(计费)', subCategory: 'TIME_BILL' },
  { billingUnit: '吨/立方/托', unitCode: 'DW_BILL_MIX', unitSymbol: '吨/立方/托', nameCn: '吨/立方/托(计费)', subCategory: 'QTY_BILL' },
  { billingUnit: 'TEU', unitCode: 'DW_BILL_TEU', unitSymbol: 'TEU', nameCn: 'TEU(计费)', subCategory: 'QTY_BILL' },
  { billingUnit: "20'", unitCode: 'DW_BILL_20FT', unitSymbol: "20'", nameCn: "20尺柜(计费)", subCategory: 'QTY_BILL' },
  { billingUnit: "40'", unitCode: 'DW_BILL_40FT', unitSymbol: "40'", nameCn: "40尺柜(计费)", subCategory: 'QTY_BILL' },
  { billingUnit: '%', unitCode: 'DW_BILL_PCT', unitSymbol: '%', nameCn: '百分比(计费)', subCategory: 'QTY_BILL' },
];

/** 化工货类单价（成本/报价基准） */
export const CHEMICAL_CLASS_PRICES: Record<string, Record<string, number>> = {
  '进（出）仓费': { 高危: 50, 甲类: 40, 乙类: 30, 丙危: 20, 丙一: 18, 丙二: 15 },
  '仓储费': { 高危: 30, 甲类: 10, 乙类: 7, 丙危: 5, 丙一: 2, 丙二: 1.5 },
};

export function mapCargoTypeToClass(cargoTypeCode?: string | null, isDangerous?: boolean): CargoClass {
  if (!cargoTypeCode && !isDangerous) return '普货';
  const code = (cargoTypeCode ?? '').toUpperCase();
  if (code === 'H' || code === 'P') return '高危';
  if (code === 'J') return '甲类';
  if (code === 'Y') return '乙类';
  if (code === 'N') return '丙危';
  if (code === 'B') return '丙一';
  if (code === 'G' && isDangerous) return '丙二';
  if (isDangerous || CHEMICAL_CARGO_CODES.has(code)) return '丙危';
  return '普货';
}

export function isChemicalCargo(cargoClass: string): boolean {
  return cargoClass !== '普货';
}

export function resolveTempCoeff(tempZone?: string | null): number {
  if (!tempZone) return 1;
  for (const [key, coeff] of Object.entries(TEMP_ZONE_COEFF)) {
    if (tempZone.includes(key)) return coeff;
  }
  return 1;
}
