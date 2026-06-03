import type { Sku } from "./api";
import type { CategoryL1Def, CategoryL2Def, CategoryL3Def, SkuLocalQuery } from "./product-category-constants";

export type CategoryLevel = 1 | 2 | 3;

export interface CategoryTreeNode {
  key: string;
  label: string;
  level: CategoryLevel;
  l1Key: string;
  l1Label: string;
  l2Key?: string;
  l2Label?: string;
  l3Key?: string;
  l3Label?: string;
  count: number;
  children: CategoryTreeNode[];
}

export function normCategoryL1(value?: string | null) {
  const t = value?.trim();
  return t || "(未分类)";
}

function countSkusL1(skus: Sku[], l1Label: string) {
  return skus.filter((s) => normCategoryL1(s.categoryLevel1) === l1Label).length;
}

function countSkusL2(skus: Sku[], l1Label: string, l2Label: string) {
  return skus.filter(
    (s) =>
      normCategoryL1(s.categoryLevel1) === l1Label &&
      s.categoryLevel2?.trim() === l2Label,
  ).length;
}

function countSkusL3(skus: Sku[], l1Label: string, l2Label: string, l3Label: string) {
  return skus.filter(
    (s) =>
      normCategoryL1(s.categoryLevel1) === l1Label &&
      s.categoryLevel2?.trim() === l2Label &&
      s.categoryLevel3?.trim() === l3Label,
  ).length;
}

function buildL3Nodes(
  skus: Sku[],
  l1Label: string,
  l2Label: string,
  l1Key: string,
  l2Key: string,
  catalogL3: CategoryL3Def[],
  getL3Label: (l1Key: string, l2Key: string, l3Key: string) => string,
  hiddenL3?: Set<string>,
) {
  const nodeMap = new Map<string, CategoryTreeNode>();

  for (const l3 of catalogL3) {
    const label = getL3Label(l1Key, l2Key, l3.key);
    nodeMap.set(l3.key, {
      key: `${l1Key}|${l2Key}|${l3.key}`,
      label,
      level: 3,
      l1Key,
      l1Label,
      l2Key,
      l2Label,
      l3Key: l3.key,
      l3Label: label,
      count: countSkusL3(skus, l1Label, l2Label, label),
      children: [],
    });
  }

  for (const sku of skus) {
    if (normCategoryL1(sku.categoryLevel1) !== l1Label) continue;
    if (sku.categoryLevel2?.trim() !== l2Label) continue;
    const l3 = sku.categoryLevel3?.trim();
    if (!l3) continue;
    const skuKey = `sku:${l3}`;
    if (hiddenL3?.has(`${l1Key}:${l2Key}:${skuKey}`)) continue;
    const existing = [...nodeMap.values()].find((n) => n.l3Label === l3);
    if (existing) {
      existing.count = countSkusL3(skus, l1Label, l2Label, l3);
      continue;
    }
    nodeMap.set(skuKey, {
      key: `${l1Key}|${l2Key}|${skuKey}`,
      label: l3,
      level: 3,
      l1Key,
      l1Label,
      l2Key,
      l2Label,
      l3Label: l3,
      count: countSkusL3(skus, l1Label, l2Label, l3),
      children: [],
    });
  }

  const nodes = [...nodeMap.values()];
  nodes.sort((a, b) => a.label.localeCompare(b.label, "zh"));
  return nodes;
}

export interface BuildCatalogTreeOpts {
  allL1: CategoryL1Def[];
  getL1Label: (key: string) => string;
  getL2Label: (l1Key: string, l2Key: string) => string;
  getL3Label: (l1Key: string, l2Key: string, l3Key: string) => string;
  subsForL1: (l1Key: string) => CategoryL2Def[];
  l3ForL2: (l1Key: string, l2Key: string) => CategoryL3Def[];
  hiddenL3?: Set<string>;
}

export function buildCatalogTree(skus: Sku[], opts: BuildCatalogTreeOpts): CategoryTreeNode[] {
  const { allL1, getL1Label, getL2Label, getL3Label, subsForL1, l3ForL2, hiddenL3 } = opts;
  const roots: CategoryTreeNode[] = [];

  for (const l1 of allL1) {
    const l1Label = getL1Label(l1.key);
    const l2Nodes: CategoryTreeNode[] = [];
    for (const l2 of subsForL1(l1.key)) {
      const l2Label = getL2Label(l1.key, l2.key);
      const l3Nodes = buildL3Nodes(
        skus,
        l1Label,
        l2Label,
        l1.key,
        l2.key,
        l3ForL2(l1.key, l2.key),
        getL3Label,
        hiddenL3,
      );
      l2Nodes.push({
        key: `${l1.key}|${l2.key}`,
        label: l2Label,
        level: 2,
        l1Key: l1.key,
        l1Label,
        l2Key: l2.key,
        l2Label,
        count: countSkusL2(skus, l1Label, l2Label),
        children: l3Nodes,
      });
    }
    roots.push({
      key: l1.key,
      label: l1Label,
      level: 1,
      l1Key: l1.key,
      l1Label,
      count: countSkusL1(skus, l1Label),
      children: l2Nodes,
    });
  }

  return roots;
}

export function filterSkusByCategoryNode(skus: Sku[], node: CategoryTreeNode | null) {
  if (!node) return skus;
  return skus.filter((sku) => {
    const l1 = normCategoryL1(sku.categoryLevel1);
    if (node.level === 1) return l1 === node.l1Label;
    if (node.level === 2) {
      return l1 === node.l1Label && sku.categoryLevel2?.trim() === node.l2Label;
    }
    return (
      l1 === node.l1Label &&
      sku.categoryLevel2?.trim() === node.l2Label &&
      sku.categoryLevel3?.trim() === node.l3Label
    );
  });
}

export function applySkuLocalQuery(skus: Sku[], q: SkuLocalQuery) {
  return skus.filter((s) => {
    if (q.ownerId && s.ownerId !== q.ownerId) {
      return false;
    }
    if (q.materialNo?.trim() && !s.materialNo.toLowerCase().includes(q.materialNo.trim().toLowerCase())) {
      return false;
    }
    if (q.nameCn?.trim() && !s.nameCn.toLowerCase().includes(q.nameCn.trim().toLowerCase())) {
      return false;
    }
    if (q.nameEn?.trim() && !(s.nameEn ?? "").toLowerCase().includes(q.nameEn.trim().toLowerCase())) {
      return false;
    }
    if (q.spec?.trim()) {
      const spec = (s.spec ?? s.model ?? s.dimensions ?? "").toLowerCase();
      if (!spec.includes(q.spec.trim().toLowerCase())) return false;
    }
    if (q.brand?.trim()) {
      const kw = q.brand.trim().toLowerCase();
      if (!(s.brand ?? "").toLowerCase().includes(kw)) return false;
    }
    if (q.category?.trim()) {
      const cat = q.category.trim().toLowerCase();
      const l1 = (s.categoryLevel1?.trim() || "(未分类)").toLowerCase();
      const l2 = (s.categoryLevel2 ?? "").toLowerCase();
      const l3 = (s.categoryLevel3 ?? "").toLowerCase();
      const path = [l1, l2, l3].filter(Boolean).join(" / ");
      if (!l1.includes(cat) && !l2.includes(cat) && !l3.includes(cat) && !path.includes(cat)) {
        return false;
      }
    }
    return true;
  });
}

export function categoryNodeTitle(node: CategoryTreeNode | null) {
  if (!node) return "全部";
  if (node.level === 1) return node.l1Label;
  if (node.level === 2) return `${node.l1Label} / ${node.l2Label}`;
  return `${node.l1Label} / ${node.l2Label} / ${node.l3Label}`;
}

export function findTreeNode(
  tree: CategoryTreeNode[],
  key: string,
): CategoryTreeNode | undefined {
  for (const n of tree) {
    if (n.key === key) return n;
    const found = findTreeNode(n.children, key);
    if (found) return found;
  }
  return undefined;
}

/** 树节点括号内展示数量：优先 SKU 数，无 SKU 时展示下级目录数 */
export function categoryTreeDisplayCount(node: CategoryTreeNode): number {
  if (node.level === 3) return node.count;
  const catalogCount =
    node.level === 1
      ? node.children.length + node.children.reduce((sum, l2) => sum + l2.children.length, 0)
      : node.children.length;
  return Math.max(node.count, catalogCount);
}
