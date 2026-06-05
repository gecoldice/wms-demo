/** 阶梯拣货费规则（快消品，元/单） */
export interface PickTierRule {
  minPieces: number;
  maxPieces: number | null;
  baseAmount: number;
  extraPerPiece?: number;
  label: string;
}

export const PICK_FEE_TIERS: PickTierRule[] = [
  { minPieces: 1, maxPieces: 2, baseAmount: 2.0, label: '1-2件' },
  { minPieces: 3, maxPieces: 5, baseAmount: 2.8, label: '3-5件' },
  { minPieces: 6, maxPieces: 10, baseAmount: 4.0, label: '6-10件' },
  { minPieces: 11, maxPieces: null, baseAmount: 4.5, extraPerPiece: 0.2, label: '10件以上' },
];

export function calcTieredPickFee(pieceCount: number): {
  amount: number;
  tier: PickTierRule;
  formula: string;
} {
  if (pieceCount <= 0) {
    return { amount: 0, tier: PICK_FEE_TIERS[0], formula: '0' };
  }
  const tier =
    PICK_FEE_TIERS.find(
      (t) =>
        pieceCount >= t.minPieces &&
        (t.maxPieces === null || pieceCount <= t.maxPieces),
    ) ?? PICK_FEE_TIERS[PICK_FEE_TIERS.length - 1];

  let amount = tier.baseAmount;
  if (tier.extraPerPiece && tier.minPieces > 10) {
    amount = tier.baseAmount + tier.extraPerPiece * (pieceCount - 10);
  } else if (tier.extraPerPiece && pieceCount > 10) {
    amount = tier.baseAmount + tier.extraPerPiece * (pieceCount - 10);
  }

  amount = Math.round(amount * 100) / 100;
  const formula =
    tier.extraPerPiece && pieceCount > 10
      ? `${tier.baseAmount} + ${tier.extraPerPiece} × (${pieceCount} - 10) = ${amount}`
      : `${tier.baseAmount}（${tier.label}）`;

  return { amount, tier, formula };
}

/** 超库龄附加费率 */
export interface AgingSurchargeTier {
  minDays: number;
  maxDays: number | null;
  surchargeRate: number;
  label: string;
}

export const AGING_SURCHARGE_TIERS: AgingSurchargeTier[] = [
  { minDays: 0, maxDays: 30, surchargeRate: 0, label: '30天内' },
  { minDays: 31, maxDays: 60, surchargeRate: 0.2, label: '30-60天' },
  { minDays: 61, maxDays: 90, surchargeRate: 0.5, label: '60-90天' },
  { minDays: 91, maxDays: null, surchargeRate: 1.0, label: '90天以上' },
];

export function resolveAgingSurcharge(ageDays: number): AgingSurchargeTier {
  return (
    AGING_SURCHARGE_TIERS.find(
      (t) =>
        ageDays >= t.minDays && (t.maxDays === null || ageDays <= t.maxDays),
    ) ?? AGING_SURCHARGE_TIERS[AGING_SURCHARGE_TIERS.length - 1]
  );
}

/** 拆装箱费（箱型 × 货类） */
export const CONTAINER_UNPACK_PRICES: Record<
  string,
  Record<string, number>
> = {
  "20'": { 普货: 200, 高危: 500, 甲类: 400, 乙类: 300, 丙危: 200, 丙一: 200, 丙二: 200 },
  "40'": { 普货: 350, 高危: 900, 甲类: 800, 乙类: 600, 丙危: 400, 丙一: 400, 丙二: 400 },
};

/** 化工打托服务项默认单价 */
export const CHEM_PALLET_SERVICE_PRICES: Record<string, number> = {
  标准打托: 20,
  单免打托: 135,
  双免打托: 145,
  单熏打托: 135,
  双熏打托: 145,
  定托打托: 155,
  'CP1/CP3/CP9打托': 135,
  塑托打托: 155,
  护角打托: 75,
};

export function inferPalletServiceItem(palletStandard?: string | null): string {
  if (!palletStandard) return '标准打托';
  const s = palletStandard.toUpperCase();
  if (s.includes('护角')) return '护角打托';
  if (s.includes('塑')) return '塑托打托';
  if (s.includes('CP')) return 'CP1/CP3/CP9打托';
  if (s.includes('双免')) return '双免打托';
  if (s.includes('单免')) return '单免打托';
  if (s.includes('双熏')) return '双熏打托';
  if (s.includes('单熏')) return '单熏打托';
  if (s.includes('定托')) return '定托打托';
  return '标准打托';
}
