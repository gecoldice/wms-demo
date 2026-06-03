import type { Sku } from "./api";
import type { BrandL1Def, BrandL2Def, BrandL3Def, BrandSkuLocalQuery } from "./brand-category-constants";

export type BrandLevel = 1 | 2 | 3;

export interface BrandTreeNode {
  key: string;
  label: string;
  level: BrandLevel;
  l1Key: string;
  l1Label: string;
  l2Key?: string;
  l2Label?: string;
  l3Key?: string;
  l3Label?: string;
  count: number;
  children: BrandTreeNode[];
}

export function normBrand(value?: string | null) {
  const t = value?.trim();
  return t || "(无品牌)";
}

function countSkusByBrand(skus: Sku[], brandLabel: string) {
  return skus.filter((s) => normBrand(s.brand) === brandLabel).length;
}

function countSkusForLabels(skus: Sku[], labels: Set<string>) {
  return skus.filter((s) => labels.has(normBrand(s.brand))).length;
}

export function collectDescendantBrandLabels(node: BrandTreeNode): Set<string> {
  const labels = new Set<string>();
  const walk = (n: BrandTreeNode) => {
    if (n.level === 3) labels.add(n.l3Label ?? n.label);
    else n.children.forEach(walk);
  };
  walk(node);
  return labels;
}

function buildL3Nodes(
  skus: Sku[],
  l1Key: string,
  l2Key: string,
  catalogL3: BrandL3Def[],
  getL3Label: (l1Key: string, l2Key: string, l3Key: string) => string,
  hiddenL3?: Set<string>,
) {
  const nodeMap = new Map<string, BrandTreeNode>();

  for (const l3 of catalogL3) {
    const label = getL3Label(l1Key, l2Key, l3.key);
    nodeMap.set(l3.key, {
      key: `${l1Key}|${l2Key}|${l3.key}`,
      label,
      level: 3,
      l1Key,
      l1Label: "",
      l2Key,
      l2Label: "",
      l3Key: l3.key,
      l3Label: label,
      count: countSkusByBrand(skus, label),
      children: [],
    });
  }

  for (const sku of skus) {
    const b = sku.brand?.trim();
    if (!b) continue;
    const skuKey = `sku:${b}`;
    if (hiddenL3?.has(`${l1Key}:${l2Key}:${skuKey}`)) continue;
    const existing = [...nodeMap.values()].find((n) => n.l3Label === b);
    if (existing) {
      existing.count = countSkusByBrand(skus, b);
      continue;
    }
    nodeMap.set(skuKey, {
      key: `${l1Key}|${l2Key}|${skuKey}`,
      label: b,
      level: 3,
      l1Key,
      l1Label: "",
      l2Key,
      l2Label: "",
      l3Label: b,
      count: countSkusByBrand(skus, b),
      children: [],
    });
  }

  const nodes = [...nodeMap.values()];
  nodes.sort((a, b) => a.label.localeCompare(b.label, "zh"));
  return nodes;
}

export interface BuildBrandTreeOpts {
  allL1: BrandL1Def[];
  getL1Label: (key: string) => string;
  getL2Label: (l1Key: string, l2Key: string) => string;
  getL3Label: (l1Key: string, l2Key: string, l3Key: string) => string;
  subsForL1: (l1Key: string) => BrandL2Def[];
  l3ForL2: (l1Key: string, l2Key: string) => BrandL3Def[];
  hiddenL3?: Set<string>;
}

export function buildBrandTree(skus: Sku[], opts: BuildBrandTreeOpts): BrandTreeNode[] {
  const { allL1, getL1Label, getL2Label, getL3Label, subsForL1, l3ForL2, hiddenL3 } = opts;
  const roots: BrandTreeNode[] = [];

  for (const l1 of allL1) {
    const l1Label = getL1Label(l1.key);
    const l2Nodes: BrandTreeNode[] = [];
    for (const l2 of subsForL1(l1.key)) {
      const l2Label = getL2Label(l1.key, l2.key);
      const l3Nodes = buildL3Nodes(skus, l1.key, l2.key, l3ForL2(l1.key, l2.key), getL3Label, hiddenL3);
      for (const n of l3Nodes) {
        n.l1Label = l1Label;
        n.l2Label = l2Label;
      }
      const l2Labels = collectDescendantBrandLabels({
        key: "",
        label: "",
        level: 2,
        l1Key: l1.key,
        l1Label,
        l2Key: l2.key,
        l2Label,
        count: 0,
        children: l3Nodes,
      });
      l2Nodes.push({
        key: `${l1.key}|${l2.key}`,
        label: l2Label,
        level: 2,
        l1Key: l1.key,
        l1Label,
        l2Key: l2.key,
        l2Label,
        count: countSkusForLabels(skus, l2Labels),
        children: l3Nodes,
      });
    }
    const l1Labels = new Set<string>();
    for (const l2 of l2Nodes) {
      collectDescendantBrandLabels(l2).forEach((x) => l1Labels.add(x));
    }
    roots.push({
      key: l1.key,
      label: l1Label,
      level: 1,
      l1Key: l1.key,
      l1Label,
      count: countSkusForLabels(skus, l1Labels),
      children: l2Nodes,
    });
  }

  return roots;
}

export function filterSkusByBrandNode(skus: Sku[], node: BrandTreeNode | null) {
  if (!node) return skus;
  if (node.level === 3) {
    const label = node.l3Label ?? node.label;
    return skus.filter((s) => normBrand(s.brand) === label);
  }
  const labels = collectDescendantBrandLabels(node);
  return skus.filter((s) => labels.has(normBrand(s.brand)));
}

export function applyBrandSkuLocalQuery(skus: Sku[], q: BrandSkuLocalQuery) {
  return skus.filter((s) => {
    if (q.ownerId && s.ownerId !== q.ownerId) return false;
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
      if (!normBrand(s.brand).toLowerCase().includes(kw)) return false;
    }
    return true;
  });
}

export function brandNodeTitle(node: BrandTreeNode | null) {
  if (!node) return "全部";
  if (node.level === 1) return node.l1Label;
  if (node.level === 2) return `${node.l1Label} / ${node.l2Label}`;
  return `${node.l1Label} / ${node.l2Label} / ${node.l3Label}`;
}

export function findBrandTreeNode(tree: BrandTreeNode[], key: string): BrandTreeNode | undefined {
  for (const n of tree) {
    if (n.key === key) return n;
    const found = findBrandTreeNode(n.children, key);
    if (found) return found;
  }
  return undefined;
}

/** 树节点括号内展示数量：优先 SKU 数，无 SKU 时展示下级目录数 */
export function brandTreeDisplayCount(node: BrandTreeNode): number {
  if (node.level === 3) return node.count;
  const catalogCount =
    node.level === 1
      ? node.children.length + node.children.reduce((sum, l2) => sum + l2.children.length, 0)
      : node.children.length;
  return Math.max(node.count, catalogCount);
}
