interface SkuLocationTraits {
  isValuable?: boolean | null;
  temperatureManaged?: boolean | null;
  temperatureControlType?: string | null;
  storageType?: string | null;
}

interface CompartmentTempTraits {
  temperatureType?: string | null;
  storageType?: string | null;
}

const FROZEN_HINTS = ['冷冻', '冻', 'FROZEN', 'FREEZER'];
const COLD_HINTS = ['冷藏', '恒温', 'CHILL', 'COLD', 'REFRIGERAT'];
const AMBIENT_HINTS = ['常温', 'AMBIENT', 'ROOM'];

function normTemp(value?: string | null): string {
  return (value ?? '').trim().toUpperCase();
}

function isFrozen(value?: string | null): boolean {
  const v = normTemp(value);
  return FROZEN_HINTS.some((h) => v.includes(h.toUpperCase()));
}

function isCold(value?: string | null): boolean {
  const v = normTemp(value);
  return COLD_HINTS.some((h) => v.includes(h.toUpperCase()));
}

function isAmbient(value?: string | null): boolean {
  const v = normTemp(value);
  if (!v) return true;
  return AMBIENT_HINTS.some((h) => v.includes(h.toUpperCase())) && !isFrozen(v) && !isCold(v);
}

function skuTempLabel(sku: SkuLocationTraits): string {
  return sku.temperatureControlType || sku.storageType || (sku.temperatureManaged ? '温控' : '常温');
}

function compartmentTempLabel(compartment?: CompartmentTempTraits | null): string {
  if (!compartment) return '常温';
  return compartment.temperatureType || compartment.storageType || '常温';
}

export function assertTemperatureMatch(
  sku: SkuLocationTraits,
  compartment?: CompartmentTempTraits | null,
) {
  const skuLabel = skuTempLabel(sku);
  const locLabel = compartmentTempLabel(compartment);
  if (isFrozen(skuLabel) && !isFrozen(locLabel)) {
    throw new Error('温控不匹配');
  }
  if (isCold(skuLabel) && isAmbient(locLabel)) {
    throw new Error('温控不匹配');
  }
}

const REMARK_SKU_RULES: { keyword: string; check: (sku: SkuLocationTraits) => boolean; message: string }[] = [
  {
    keyword: '贵重品',
    check: (sku) => sku.isValuable === true,
    message: '该库位备注含「贵重品」，只能存放贵重品 SKU',
  },
];

export function assertLocationAcceptsSku(locationRemark: string | null | undefined, sku: SkuLocationTraits) {
  const remark = locationRemark?.trim() ?? '';
  if (!remark) return;
  for (const rule of REMARK_SKU_RULES) {
    if (remark.includes(rule.keyword) && !rule.check(sku)) {
      throw new Error(rule.message);
    }
  }
}

export function assertLocationUsable(isActive: boolean, isLocked: boolean) {
  if (!isActive || isLocked) {
    throw new Error('库位不可用（已停用或 block）');
  }
}
