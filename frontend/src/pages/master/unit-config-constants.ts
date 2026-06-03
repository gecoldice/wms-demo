export type UnitCategoryKey = 'MEASURE' | 'BILLING' | 'PACKAGING' | 'TIME' | 'TEMPERATURE';

export interface UnitSubCategory {
  key: string;
  label: string;
}

export interface UnitCategory {
  key: UnitCategoryKey;
  label: string;
}

export const UNIT_CATEGORIES: UnitCategory[] = [
  { key: 'MEASURE', label: '计量单位' },
  { key: 'BILLING', label: '计费单位' },
  { key: 'PACKAGING', label: '包装单位' },
  { key: 'TIME', label: '时间单位' },
  { key: 'TEMPERATURE', label: '温度单位' },
];

export const UNIT_SUB_CATEGORIES: Record<UnitCategoryKey, UnitSubCategory[]> = {
  MEASURE: [
    { key: 'WEIGHT', label: '重量单位' },
    { key: 'LENGTH', label: '长度单位' },
    { key: 'AREA', label: '面积单位' },
    { key: 'VOLUME', label: '体积单位' },
    { key: 'SPEC', label: '规格单位' },
    { key: 'SPEED', label: '速度单位' },
    { key: 'PRESSURE', label: '压力单位' },
    { key: 'CONCENTRATION', label: '浓度单位' },
    { key: 'DENSITY', label: '密度单位' },
    { key: 'FLOW', label: '流量单位' },
  ],
  BILLING: [
    { key: 'WEIGHT_BILL', label: '重量计费' },
    { key: 'VOLUME_BILL', label: '体积计费' },
    { key: 'AREA_BILL', label: '面积计费' },
    { key: 'TIME_BILL', label: '时间计费' },
    { key: 'QTY_BILL', label: '数量计费' },
  ],
  PACKAGING: [
    { key: 'INNER', label: '内包装' },
    { key: 'MIDDLE', label: '中包装' },
    { key: 'OUTER', label: '外包装' },
    { key: 'PALLET', label: '托盘单位' },
  ],
  TIME: [
    { key: 'SECOND', label: '秒级单位' },
    { key: 'MINUTE', label: '分钟单位' },
    { key: 'HOUR', label: '小时单位' },
    { key: 'DAY', label: '日单位' },
    { key: 'MONTH', label: '月单位' },
    { key: 'YEAR', label: '年单位' },
  ],
  TEMPERATURE: [
    { key: 'CELSIUS', label: '摄氏温度' },
    { key: 'FAHRENHEIT', label: '华氏温度' },
    { key: 'KELVIN', label: '开尔文温度' },
  ],
};

export const DEMO_USER = { name: '系统管理员', id: 'admin' };

export function subCategoryLabel(category: UnitCategoryKey, subKey: string) {
  return UNIT_SUB_CATEGORIES[category]?.find((s) => s.key === subKey)?.label ?? subKey;
}

export type CsvDelimiter = ',' | '\t';

export function detectCsvDelimiter(line: string): CsvDelimiter {
  const tabs = (line.match(/\t/g) ?? []).length;
  const commas = (line.match(/,/g) ?? []).length;
  return tabs > commas ? '\t' : ',';
}

export function parseDelimitedRow(line: string, delimiter: CsvDelimiter): string[] {
  if (delimiter === '\t') {
    return line.split('\t').map((c) => c.trim());
  }
  const cols = line.match(/("([^"]|"")*"|[^,]+)/g);
  return (cols ?? []).map((c) => c.replace(/^"|"$/g, '').replace(/""/g, '"').trim());
}

export function categoryKeyFromLabel(label: string): UnitCategoryKey | undefined {
  const t = label.trim();
  if (!t) return undefined;
  return UNIT_CATEGORIES.find((c) => c.label === t || c.key === t)?.key;
}

export function subCategoryKeyFromLabel(category: UnitCategoryKey, label: string): string | undefined {
  const t = label.trim();
  if (!t) return undefined;
  const subs = UNIT_SUB_CATEGORIES[category];
  const byKey = subs.find((s) => s.key === t);
  if (byKey) return byKey.key;
  const byLabel = subs.find((s) => s.label === t);
  if (byLabel) return byLabel.key;
  const byPrefix = subs.find((s) => s.label.startsWith(t) || s.label.includes(t));
  if (byPrefix) return byPrefix.key;
  return undefined;
}
