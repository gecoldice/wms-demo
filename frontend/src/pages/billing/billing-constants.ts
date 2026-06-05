export const BILLING_CATEGORIES = [
  { value: 'LOADING', label: '装卸进出仓' },
  { value: 'STORAGE', label: '存储费用' },
  { value: 'OUTBOUND', label: '出库操作' },
  { value: 'LABOR', label: '人工服务' },
  { value: 'ORDER_MGMT', label: '订单管理及系统' },
  { value: 'VALUE_ADD', label: '增值服务' },
  { value: 'TRANSPORT', label: '运输配送' },
  { value: 'OTHER', label: '其他费用' },
];

export const CARGO_CLASSES = [
  { value: '普货', label: '普货/快消品' },
  { value: '高危', label: '高危' },
  { value: '甲类', label: '甲类' },
  { value: '乙类', label: '乙类' },
  { value: '丙危', label: '丙危' },
  { value: '丙一', label: '丙一' },
  { value: '丙二', label: '丙二' },
];

export const STATEMENT_STATUS = [
  { value: 'DRAFT', label: '草稿', color: 'default' },
  { value: 'CALCULATED', label: '已计费', color: 'processing' },
  { value: 'CONFIRMED', label: '已确认', color: 'success' },
  { value: 'CANCELLED', label: '已取消', color: 'error' },
];

export function categoryLabel(key: string) {
  return BILLING_CATEGORIES.find((c) => c.value === key)?.label ?? key;
}

export function statusLabel(status: string) {
  return STATEMENT_STATUS.find((s) => s.value === status)?.label ?? status;
}

export function statusColor(status: string) {
  return STATEMENT_STATUS.find((s) => s.value === status)?.color ?? 'default';
}
