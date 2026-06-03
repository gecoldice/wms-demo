import {
  buildCategoryDetailRows,
  CATEGORY_DETAIL_COLUMNS,
  type CategoryDetailRow,
} from "./category-detail-rows";
import { loadStatusCategoryMeta } from "./category-entry-meta";
import {
  DEFAULT_STATUS_CATEGORIES,
  initStatusCategoryCodes,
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
  STATUS_CATEGORY_CODES_KEY,
} from "./status-category-constants";
import { getDirCodeFromMap } from "./status-code-resolver";
import { loadCodeMap } from "./master-code";

export type StatusDetailRow = CategoryDetailRow;

export const STATUS_DETAIL_COLUMNS = [
  { title: "状态编码", dataIndex: "categoryCode", width: 100, ellipsis: true },
  ...CATEGORY_DETAIL_COLUMNS.slice(1),
];

export function buildStatusCategoryDetailRowsFromStorage(): StatusDetailRow[] {
  const statusCodes = initStatusCategoryCodes(loadCustomL1(), loadCustomL2(), loadCustomL3());
  const customL1 = loadCustomL1();
  const customL2 = loadCustomL2();
  const customL3 = loadCustomL3();
  const hiddenL1 = loadHiddenL1();
  const hiddenL2 = loadHiddenL2();
  const hiddenL3 = loadHiddenL3();
  const l1o = loadL1LabelOverrides();
  const l2o = loadL2LabelOverrides();
  const l3o = loadL3LabelOverrides();

  const allL1 = [
    ...DEFAULT_STATUS_CATEGORIES.filter((c) => !hiddenL1.has(c.key)),
    ...customL1.filter((c) => !hiddenL1.has(c.key)),
  ];

  const getL1Label = (key: string) =>
    l1o[key] ??
    allL1.find((x) => x.key === key)?.label ??
    DEFAULT_STATUS_CATEGORIES.find((x) => x.key === key)?.label ??
    key;

  const subsForL1 = (l1Key: string) => {
    const builtin = DEFAULT_STATUS_CATEGORIES.find((c) => c.key === l1Key)?.children ?? [];
    const custom = customL2[l1Key] ?? [];
    return [
      ...builtin.filter((s) => !hiddenL2.has(l2DirKey(l1Key, s.key))),
      ...custom.filter((s) => !hiddenL2.has(l2DirKey(l1Key, s.key))),
    ];
  };

  const getL2Label = (l1: string, l2: string) =>
    l2o[l2DirKey(l1, l2)] ?? subsForL1(l1).find((x) => x.key === l2)?.label ?? l2;

  const l3ForL2 = (l1: string, l2: string) =>
    (customL3[l3BucketKey(l1, l2)] ?? []).filter(
      (l3) => !hiddenL3.has(l3DirKey(l1, l2, l3.key)),
    );

  const getL3Label = (l1: string, l2: string, l3: string) =>
    l3o[l3DirKey(l1, l2, l3)] ?? l3ForL2(l1, l2).find((x) => x.key === l3)?.label ?? l3;

  return buildCategoryDetailRows({
    catalog: "product",
    allL1,
    getL1Label,
    getL2Label,
    getL3Label,
    subsForL1,
    l3ForL2,
    getCode: (k) => statusCodes[k] ?? loadCodeMap(STATUS_CATEGORY_CODES_KEY)[k] ?? getDirCodeFromMap(k),
    l2DirKey,
    l3DirKey,
    metaMap: loadStatusCategoryMeta(),
  }).map((row) => ({ ...row, rowKey: `status:${row.dirKey}`, catalog: "product" as const }));
}
