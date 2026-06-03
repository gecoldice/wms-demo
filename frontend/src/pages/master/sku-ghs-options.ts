export const GHS_HAZARD_CATEGORIES = ['物理危险', '健康危险', '环境危险'];

export const GHS_PICTOGRAMS = [
  { code: 'GHS01', name: '爆炸物' },
  { code: 'GHS02', name: '易燃' },
  { code: 'GHS03', name: '氧化性' },
  { code: 'GHS04', name: '加压气体' },
  { code: 'GHS05', name: '腐蚀品' },
  { code: 'GHS06', name: '急性毒性（剧毒）' },
  { code: 'GHS07', name: '警示（刺激/致敏）' },
  { code: 'GHS08', name: '健康危害' },
  { code: 'GHS09', name: '环境危害' },
];

export const SIGNAL_WORDS = [
  { value: 'Danger', label: 'Danger（危险）' },
  { value: 'Warning', label: 'Warning（警告）' },
];

export const PACKAGING_GROUPS = [
  { value: 'Ⅰ 类包装', label: 'Ⅰ 类包装' },
  { value: 'Ⅱ 类包装', label: 'Ⅱ 类包装' },
  { value: 'Ⅲ 类包装', label: 'Ⅲ 类包装' },
  { value: '非危险货物', label: '非危险货物' },
];

export const PHYSICAL_FORMS = ['液体', '固体', '气体', '气溶胶'];

export const STORAGE_ZONES = [
  '普通货品区', '易燃液体/固体区', '氧化性物质区', '腐蚀品专区', '毒害品专区',
  '遇水易反应专区', '温控/冷链专区', '危化品隔离区',
];

export const FIRE_RISKS = [
  '甲类', '甲1', '甲2', '甲3', '甲4', '甲5', '甲6',
  '乙类', '乙1', '乙2', '乙3', '乙4', '乙5', '乙6',
  '丙1(DG)', '丙1(NDG)', '丙2(DG)', '丙2(NDG)', '丁', '戊',
];

export const CARGO_CATEGORIES = [
  '物流运输', '水处理化学品', '石化（天然气）', '涂料、油漆及树脂', '材料化学品',
  '医药材料、中间体及成药', '试剂及生物工程', '油墨及染颜料', '机械设备', '日用化学品',
  '锂电池', '芯片半导体', '电子化学品', '造纸化学品', '工业气体及氟化工', '基础化学品',
  '橡胶及塑料', '农用化学品', '催化剂及助剂', '食品与饲料添加剂', '汽车及零配件',
  '产业互联网', '香精香料', '日用消费品', '通信及电子化学', '航空航天', '胶粘剂', '其他',
];

export const WEIGHT_UNITS = ['千克', '公斤', '克', '毫克'];
export const VOLUME_UNITS = ['立方米', '立方厘米', '升', '毫升'];
export const LENGTH_UNITS = ['米', '厘米'];
export const BASE_UNITS = ['件', '个', '箱', '瓶', '桶', '千克', '公斤', '克', '毫克'];
export const EXPIRY_UNITS = ['天', '月', '年'];
export const STOCK_UNITS = ['KG', '件'];

export const SKU_STATUS_LABELS: Record<string, string> = {
  DRAFT: '初始',
  SUBMITTED: '已提交',
  APPROVED: '已审核',
};

export const DG_FIELD_KEYS = [
  'unNo', 'casNo', 'flashPoint', 'pg', 'dgClass', 'ownerClass',
  'subsidiaryRisk', 'acidBaseType', 'fireRisk', 'fireFightingMeasures',
  'ghsCategory', 'psn', 'marinePollutant', 'organicInorganic',
  'reportThreshold', 'shanghaiRestrict', 'density', 'densityUnit',
  'concentration', 'tankType', 'sadtSapt', 'item2828', 'mixingTaboo',
  'physicalForm', 'otherAttrs',
  'ghsHazardCategories', 'ghsHazardItems', 'ghsHazardClasses',
  'pictogramCodes', 'pictogramNames', 'signalWord',
  'hStatements', 'pStatements', 'hazardSummary',
  'boilingPoint', 'criticalQty', 'storageZone', 'storageConditions',
  'stackingLimit', 'handlingRequirements', 'ppeRequirements', 'emergencyMeasures',
  'msdsFileUrl', 'msdsFileName', 'msdsParseStatus', 'msdsRevisionDate',
  'monitoredChemical', 'specialControlled', 'keySupervised',
  'isMixture', 'explosivePrecursor', 'drugPrecursor', 'highlyToxic', 'isRepackaged',
] as const;

export function deriveStorageType(
  temperatureManaged: boolean,
  tempMin?: number | null,
  tempMax?: number | null,
): string {
  if (!temperatureManaged) return '常温';
  const min = tempMin ?? tempMax;
  const max = tempMax ?? tempMin;
  if (min == null && max == null) return '常温';
  const lo = min ?? max!;
  const hi = max ?? min!;
  if (lo >= 15 && hi <= 25) return '恒温';
  if (lo >= 0 && hi <= 15) return '冷藏';
  if (lo >= -18 && hi <= 0) return '冷冻';
  return '温控';
}