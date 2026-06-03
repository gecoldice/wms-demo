/** docs/03 section 9 stocktake types */
export const StocktakeType = {
  SIMPLE: 'SIMPLE',
  DYNAMIC: 'DYNAMIC',
  FULL: 'FULL',
} as const;

export type StocktakeTypeValue =
  (typeof StocktakeType)[keyof typeof StocktakeType];

export const StocktakeStatus = {
  DRAFT: 'DRAFT',
  FROZEN: 'FROZEN',
  COUNTING: 'COUNTING',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;

export const AdjustmentStatus = {
  PENDING: 'PENDING',
  APPLIED: 'APPLIED',
} as const;

export const STOCKTAKE_REF_TYPE = 'STOCKTAKE';
