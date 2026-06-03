import {
  BRAND_CATEGORY_CODES_KEY,
  DEFAULT_BRAND_CATEGORIES,
  initBrandCategoryCodes,
  l2DirKey as brandL2DirKey,
  l3BucketKey as brandL3BucketKey,
  l3DirKey as brandL3DirKey,
  loadCustomL1 as loadBrandCustomL1,
  loadCustomL2 as loadBrandCustomL2,
  loadCustomL3 as loadBrandCustomL3,
  loadHiddenL1 as loadBrandHiddenL1,
  loadHiddenL2 as loadBrandHiddenL2,
  loadHiddenL3 as loadBrandHiddenL3,
  loadL1LabelOverrides as loadBrandL1Overrides,
  loadL2LabelOverrides as loadBrandL2Overrides,
  loadL3LabelOverrides as loadBrandL3Overrides,
} from "./brand-category-constants";
import { loadCodeMap } from "./master-code";
import {
  DEFAULT_PRODUCT_CATEGORIES,
  PRODUCT_CATEGORY_CODES_KEY,
  initProductCategoryCodes,
  l2DirKey,
  l3BucketKey,
  l3DirKey,
  loadCustomL1,
  loadCustomL2,
  loadCustomL3,
  loadHiddenL1,
  loadHiddenL2,
  loadHiddenL3,
  loadL1LabelOverrides,
  loadL2LabelOverrides,
  loadL3LabelOverrides,
} from "./product-category-constants";
import {
  type CategoryEntryMeta,
  formatMetaTime,
  loadBrandCategoryMeta,
  loadProductCategoryMeta,
} from "./category-entry-meta";

export type CatalogKind = "product" | "brand";

export interface CategoryDetailRow {
  rowKey: string;
  catalog: CatalogKind;
  level: 1 | 2 | 3;
  dirKey: string;
  categoryCode: string;
  nameCn: string;
  nameEn: string;
  /** 对应一级商品/品牌分类类型 */
  maintType: string;
  remark: string;
  createdBy: string;
  createdById: string;
  createdAt: string;
  updatedBy: string;
  updatedById: string;
  updatedAt: string;
}

export interface BuildCategoryRowsParams {
  catalog: CatalogKind;
  allL1: { key: string; label: string; children?: { key: string; label: string }[] }[];
  getL1Label: (key: string) => string;
  getL2Label: (l1Key: string, l2Key: string) => string;
  getL3Label: (l1Key: string, l2Key: string, l3Key: string) => string;
  subsForL1: (l1Key: string) => { key: string; label: string }[];
  l3ForL2: (l1Key: string, l2Key: string) => { key: string; label: string }[];
  getCode: (dirKey: string) => string;
  l2DirKey: (l1: string, l2: string) => string;
  l3DirKey: (l1: string, l2: string, l3: string) => string;
  metaMap: Record<string, CategoryEntryMeta>;
}

function rowFromMeta(
  params: BuildCategoryRowsParams,
  level: 1 | 2 | 3,
  dirKey: string,
  nameCn: string,
  maintType: string,
): CategoryDetailRow {
  const meta = params.metaMap[dirKey] ?? {};
  return {
    rowKey: `${params.catalog}:${dirKey}`,
    catalog: params.catalog,
    level,
    dirKey,
    categoryCode: params.getCode(dirKey),
    nameCn,
    nameEn: meta.nameEn ?? "",
    maintType,
    remark: meta.remark ?? "",
    createdBy: meta.createdBy ?? "",
    createdById: meta.createdById ?? "",
    createdAt: formatMetaTime(meta.createdAt),
    updatedBy: meta.updatedBy ?? "",
    updatedById: meta.updatedById ?? "",
    updatedAt: formatMetaTime(meta.updatedAt),
  };
}

export function buildCategoryDetailRows(params: BuildCategoryRowsParams): CategoryDetailRow[] {
  const rows: CategoryDetailRow[] = [];
  for (const l1 of params.allL1) {
    const l1Type = params.getL1Label(l1.key);
    rows.push(rowFromMeta(params, 1, l1.key, l1Type, l1Type));
    for (const l2 of params.subsForL1(l1.key)) {
      const l2Key = params.l2DirKey(l1.key, l2.key);
      rows.push(rowFromMeta(params, 2, l2Key, params.getL2Label(l1.key, l2.key), l1Type));
      for (const l3 of params.l3ForL2(l1.key, l2.key)) {
        rows.push(
          rowFromMeta(
            params,
            3,
            params.l3DirKey(l1.key, l2.key, l3.key),
            params.getL3Label(l1.key, l2.key, l3.key),
            l1Type,
          ),
        );
      }
    }
  }
  return rows;
}

export function buildAllCategoryDetailRows(
  productParams: Omit<BuildCategoryRowsParams, "metaMap">,
  brandParams: Omit<BuildCategoryRowsParams, "metaMap">,
): CategoryDetailRow[] {
  return [
    ...buildCategoryDetailRows({ ...productParams, metaMap: loadProductCategoryMeta() }),
    ...buildCategoryDetailRows({ ...brandParams, metaMap: loadBrandCategoryMeta() }),
  ];
}

/** 从 localStorage 快照构建商品+品牌全部分类明细行 */
export function buildAllCategoryDetailRowsFromStorage(): CategoryDetailRow[] {
  const productCodes = initProductCategoryCodes(loadCustomL1(), loadCustomL2(), loadCustomL3());
  const brandCodes = initBrandCategoryCodes(
    loadBrandCustomL1(),
    loadBrandCustomL2(),
    loadBrandCustomL3(),
  );

  const pCustomL1 = loadCustomL1();
  const pCustomL2 = loadCustomL2();
  const pCustomL3 = loadCustomL3();
  const pHiddenL1 = loadHiddenL1();
  const pHiddenL2 = loadHiddenL2();
  const pHiddenL3 = loadHiddenL3();
  const pL1o = loadL1LabelOverrides();
  const pL2o = loadL2LabelOverrides();
  const pL3o = loadL3LabelOverrides();

  const productAllL1 = [
    ...DEFAULT_PRODUCT_CATEGORIES.filter((c) => !pHiddenL1.has(c.key)),
    ...pCustomL1.filter((c) => !pHiddenL1.has(c.key)),
  ];

  const getPL1 = (key: string) =>
    pL1o[key] ??
    productAllL1.find((x) => x.key === key)?.label ??
    DEFAULT_PRODUCT_CATEGORIES.find((x) => x.key === key)?.label ??
    key;
  const subsP = (l1Key: string) => {
    const builtin = DEFAULT_PRODUCT_CATEGORIES.find((c) => c.key === l1Key)?.children ?? [];
    const custom = pCustomL2[l1Key] ?? [];
    return [
      ...builtin.filter((s) => !pHiddenL2.has(l2DirKey(l1Key, s.key))),
      ...custom.filter((s) => !pHiddenL2.has(l2DirKey(l1Key, s.key))),
    ];
  };
  const getPL2 = (l1: string, l2: string) =>
    pL2o[l2DirKey(l1, l2)] ?? subsP(l1).find((x) => x.key === l2)?.label ?? l2;
  const l3P = (l1: string, l2: string) =>
    (pCustomL3[l3BucketKey(l1, l2)] ?? []).filter(
      (l3) => !pHiddenL3.has(l3DirKey(l1, l2, l3.key)),
    );
  const getPL3 = (l1: string, l2: string, l3: string) =>
    pL3o[l3DirKey(l1, l2, l3)] ?? l3P(l1, l2).find((x) => x.key === l3)?.label ?? l3;

  const bCustomL1 = loadBrandCustomL1();
  const bCustomL2 = loadBrandCustomL2();
  const bCustomL3 = loadBrandCustomL3();
  const bHiddenL1 = loadBrandHiddenL1();
  const bHiddenL2 = loadBrandHiddenL2();
  const bHiddenL3 = loadBrandHiddenL3();
  const bL1o = loadBrandL1Overrides();
  const bL2o = loadBrandL2Overrides();
  const bL3o = loadBrandL3Overrides();

  const brandAllL1 = [
    ...DEFAULT_BRAND_CATEGORIES.filter((c) => !bHiddenL1.has(c.key)),
    ...bCustomL1.filter((c) => !bHiddenL1.has(c.key)),
  ];
  const getBL1 = (key: string) =>
    bL1o[key] ??
    brandAllL1.find((x) => x.key === key)?.label ??
    DEFAULT_BRAND_CATEGORIES.find((x) => x.key === key)?.label ??
    key;
  const subsB = (l1Key: string) => {
    const builtin = DEFAULT_BRAND_CATEGORIES.find((c) => c.key === l1Key)?.children ?? [];
    const custom = bCustomL2[l1Key] ?? [];
    return [
      ...builtin.filter((s) => !bHiddenL2.has(brandL2DirKey(l1Key, s.key))),
      ...custom.filter((s) => !bHiddenL2.has(brandL2DirKey(l1Key, s.key))),
    ];
  };
  const getBL2 = (l1: string, l2: string) =>
    bL2o[brandL2DirKey(l1, l2)] ?? subsB(l1).find((x) => x.key === l2)?.label ?? l2;
  const l3B = (l1: string, l2: string) =>
    (bCustomL3[brandL3BucketKey(l1, l2)] ?? []).filter(
      (l3) => !bHiddenL3.has(brandL3DirKey(l1, l2, l3.key)),
    );
  const getBL3 = (l1: string, l2: string, l3: string) =>
    bL3o[brandL3DirKey(l1, l2, l3)] ?? l3B(l1, l2).find((x) => x.key === l3)?.label ?? l3;

  return buildAllCategoryDetailRows(
    {
      catalog: "product",
      allL1: productAllL1,
      getL1Label: getPL1,
      getL2Label: getPL2,
      getL3Label: getPL3,
      subsForL1: subsP,
      l3ForL2: l3P,
      getCode: (k) => productCodes[k] ?? loadCodeMap(PRODUCT_CATEGORY_CODES_KEY)[k] ?? "",
      l2DirKey,
      l3DirKey,
    },
    {
      catalog: "brand",
      allL1: brandAllL1,
      getL1Label: getBL1,
      getL2Label: getBL2,
      getL3Label: getBL3,
      subsForL1: subsB,
      l3ForL2: l3B,
      getCode: (k) => brandCodes[k] ?? loadCodeMap(BRAND_CATEGORY_CODES_KEY)[k] ?? "",
      l2DirKey: brandL2DirKey,
      l3DirKey: brandL3DirKey,
    },
  );
}

export const CATEGORY_DETAIL_COLUMNS = [
  { title: "分类编码", dataIndex: "categoryCode", width: 100, ellipsis: true },
  { title: "中文品名", dataIndex: "nameCn", width: 140, ellipsis: true },
  { title: "英文品名", dataIndex: "nameEn", width: 140, ellipsis: true },
  { title: "维护类型", dataIndex: "maintType", width: 120, ellipsis: true },
  { title: "备注", dataIndex: "remark", width: 100, ellipsis: true },
  { title: "创建人", dataIndex: "createdBy", width: 90, ellipsis: true },
  { title: "创建人ID", dataIndex: "createdById", width: 100, ellipsis: true },
  { title: "创建时间", dataIndex: "createdAt", width: 160, ellipsis: true },
  { title: "修改人", dataIndex: "updatedBy", width: 90, ellipsis: true },
  { title: "修改人ID", dataIndex: "updatedById", width: 100, ellipsis: true },
  { title: "修改时间", dataIndex: "updatedAt", width: 160, ellipsis: true },
];

export function parseCategoryDirKey(
  dirKey: string,
  level: 1 | 2 | 3,
): { l1Key: string; l2Key?: string; l3Key?: string } {
  if (level === 1) return { l1Key: dirKey };
  const parts = dirKey.split(":");
  if (level === 2) return { l1Key: parts[0], l2Key: parts[1] };
  return { l1Key: parts[0], l2Key: parts[1], l3Key: parts[2] };
}
