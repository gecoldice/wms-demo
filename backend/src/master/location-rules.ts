interface SkuLocationTraits {
  isValuable?: boolean;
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
