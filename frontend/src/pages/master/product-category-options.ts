import { useMemo } from "react";
import {
  DEFAULT_PRODUCT_CATEGORIES,
  loadCustomL1,
  loadCustomL2,
  loadCustomL3,
  loadHiddenL1,
  loadHiddenL2,
  loadHiddenL3,
  loadL1LabelOverrides,
  loadL2LabelOverrides,
  loadL3LabelOverrides,
  l2DirKey,
  l3BucketKey,
  type CategoryL1Def,
  type CategoryL2Def,
  type CategoryL3Def,
} from "./product-category-constants";

export interface ProductCategoryOptions {
  level1: string[];
  level2: string[];
  level3: string[];
  level2ByL1: Record<string, string[]>;
  level3ByL1L2: Record<string, string[]>;
}

function resolveL1Label(l1: CategoryL1Def, overrides: Record<string, string>) {
  return overrides[l1.key] ?? l1.label;
}

function resolveL2Label(l1Key: string, l2: CategoryL2Def, overrides: Record<string, string>) {
  return overrides[l2DirKey(l1Key, l2.key)] ?? l2.label;
}

function resolveL3Label(
  l1Key: string,
  l2Key: string,
  l3: CategoryL3Def,
  overrides: Record<string, string>,
) {
  return overrides[`${l1Key}:${l2Key}:${l3.key}`] ?? l3.label;
}

export function buildProductCategoryOptions(): ProductCategoryOptions {
  const hiddenL1 = loadHiddenL1();
  const hiddenL2 = loadHiddenL2();
  const hiddenL3 = loadHiddenL3();
  const customL1 = loadCustomL1();
  const customL2 = loadCustomL2();
  const customL3 = loadCustomL3();
  const l1Overrides = loadL1LabelOverrides();
  const l2Overrides = loadL2LabelOverrides();
  const l3Overrides = loadL3LabelOverrides();

  const allL1 = [...DEFAULT_PRODUCT_CATEGORIES, ...customL1].filter((l1) => !hiddenL1.has(l1.key));

  const level1: string[] = [];
  const level2: string[] = [];
  const level3: string[] = [];
  const level2ByL1: Record<string, string[]> = {};
  const level3ByL1L2: Record<string, string[]> = {};

  for (const l1 of allL1) {
    const l1Label = resolveL1Label(l1, l1Overrides);
    level1.push(l1Label);

    const l2List = [
      ...(l1.children ?? []),
      ...(customL2[l1.key] ?? []),
    ].filter((l2) => !hiddenL2.has(l2DirKey(l1.key, l2.key)));

    const l2Labels: string[] = [];
    for (const l2 of l2List) {
      const l2Label = resolveL2Label(l1.key, l2, l2Overrides);
      l2Labels.push(l2Label);
      if (!level2.includes(l2Label)) level2.push(l2Label);

      const bucket = l3BucketKey(l1.key, l2.key);
      const l3List = (customL3[bucket] ?? []).filter(
        (l3) => !hiddenL3.has(`${l1.key}:${l2.key}:${l3.key}`),
      );
      const l3Labels: string[] = [];
      for (const l3 of l3List) {
        const l3Label = resolveL3Label(l1.key, l2.key, l3, l3Overrides);
        l3Labels.push(l3Label);
        if (!level3.includes(l3Label)) level3.push(l3Label);
      }
      level3ByL1L2[`${l1Label}|${l2Label}`] = l3Labels;
    }
    level2ByL1[l1Label] = l2Labels;
  }

  return { level1, level2, level3, level2ByL1, level3ByL1L2 };
}

export function useProductCategoryOptions(): ProductCategoryOptions {
  return useMemo(() => buildProductCategoryOptions(), []);
}
