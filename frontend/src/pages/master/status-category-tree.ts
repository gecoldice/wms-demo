import type { Sku } from "./api";
import type { StatusL1Def, StatusL2Def, StatusL3Def, StatusSkuLocalQuery } from "./status-category-constants";
import { normalizeGoodsStatusCode, resolveStatusLabel } from "./status-code-resolver";

export type StatusLevel = 1 | 2 | 3;

export interface StatusTreeNode {
  key: string;
  label: string;
  level: StatusLevel;
  l1Key: string;
  l1Label: string;
  l2Key?: string;
  l2Label?: string;
  l3Key?: string;
  l3Label?: string;
  statusCode?: string;
  count: number;
  children: StatusTreeNode[];
}

export function normGoodsStatus(value?: string | null) {
  return normalizeGoodsStatusCode(value);
}

function countSkusByStatusCode(skus: Sku[], statusCode: string) {
  return skus.filter((s) => normGoodsStatus(s.goodsStatus) === statusCode).length;
}

function countSkusForCodes(skus: Sku[], codes: Set<string>) {
  return skus.filter((s) => codes.has(normGoodsStatus(s.goodsStatus))).length;
}

export function collectDescendantStatusCodes(node: StatusTreeNode): Set<string> {
  const codes = new Set<string>();
  const walk = (n: StatusTreeNode) => {
    if (n.statusCode) codes.add(n.statusCode);
    n.children.forEach(walk);
  };
  walk(node);
  return codes;
}

/** @deprecated 兼容旧调用，内部已改为编码集合 */
export function collectDescendantStatusLabels(node: StatusTreeNode): Set<string> {
  return collectDescendantStatusCodes(node);
}

function buildL3Nodes(
  skus: Sku[],
  l1Key: string,
  l2Key: string,
  catalogL3: StatusL3Def[],
  getL3Label: (l1Key: string, l2Key: string, l3Key: string) => string,
  getL3Code: (l1Key: string, l2Key: string, l3Key: string) => string,
  hiddenL3?: Set<string>,
) {
  const nodeMap = new Map<string, StatusTreeNode>();

  for (const l3 of catalogL3) {
    const label = getL3Label(l1Key, l2Key, l3.key);
    const statusCode = getL3Code(l1Key, l2Key, l3.key);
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
      statusCode,
      count: countSkusByStatusCode(skus, statusCode),
      children: [],
    });
  }

  for (const sku of skus) {
    const stCode = normGoodsStatus(sku.goodsStatus);
    if (!stCode) continue;
    const existing = [...nodeMap.values()].find((n) => n.statusCode === stCode);
    if (existing) {
      existing.count = countSkusByStatusCode(skus, stCode);
      continue;
    }
    const skuKey = `sku:${stCode}`;
    if (hiddenL3?.has(`${l1Key}:${l2Key}:${skuKey}`)) continue;
    nodeMap.set(skuKey, {
      key: `${l1Key}|${l2Key}|${skuKey}`,
      label: resolveStatusLabel(stCode),
      level: 3,
      l1Key,
      l1Label: "",
      l2Key,
      l2Label: "",
      l3Label: resolveStatusLabel(stCode),
      statusCode: stCode,
      count: countSkusByStatusCode(skus, stCode),
      children: [],
    });
  }

  const nodes = [...nodeMap.values()];
  nodes.sort((a, b) => a.label.localeCompare(b.label, "zh"));
  return nodes;
}

export interface BuildStatusTreeOpts {
  allL1: StatusL1Def[];
  getL1Label: (key: string) => string;
  getL2Label: (l1Key: string, l2Key: string) => string;
  getL3Label: (l1Key: string, l2Key: string, l3Key: string) => string;
  getL1Code: (key: string) => string;
  getL2Code: (l1Key: string, l2Key: string) => string;
  getL3Code: (l1Key: string, l2Key: string, l3Key: string) => string;
  subsForL1: (l1Key: string) => StatusL2Def[];
  l3ForL2: (l1Key: string, l2Key: string) => StatusL3Def[];
  hiddenL3?: Set<string>;
}

export function buildStatusTree(skus: Sku[], opts: BuildStatusTreeOpts): StatusTreeNode[] {
  const {
    allL1,
    getL1Label,
    getL2Label,
    getL3Label,
    getL1Code,
    getL2Code,
    getL3Code,
    subsForL1,
    l3ForL2,
    hiddenL3,
  } = opts;
  const roots: StatusTreeNode[] = [];

  for (const l1 of allL1) {
    const l1Label = getL1Label(l1.key);
    const l2Nodes: StatusTreeNode[] = [];
    for (const l2 of subsForL1(l1.key)) {
      const l2Label = getL2Label(l1.key, l2.key);
      const l2Code = getL2Code(l1.key, l2.key);
      const l3Nodes = buildL3Nodes(
        skus,
        l1.key,
        l2.key,
        l3ForL2(l1.key, l2.key),
        getL3Label,
        getL3Code,
        hiddenL3,
      );
      for (const n of l3Nodes) {
        n.l1Label = l1Label;
        n.l2Label = l2Label;
      }
      const l2Codes = collectDescendantStatusCodes({
        key: "",
        label: "",
        level: 2,
        l1Key: l1.key,
        l1Label,
        l2Key: l2.key,
        l2Label,
        statusCode: l2Code,
        count: 0,
        children: l3Nodes,
      });
      if (l2Code) l2Codes.add(l2Code);
      l2Nodes.push({
        key: `${l1.key}|${l2.key}`,
        label: l2Label,
        level: 2,
        l1Key: l1.key,
        l1Label,
        l2Key: l2.key,
        l2Label,
        statusCode: l2Code,
        count: countSkusForCodes(skus, l2Codes),
        children: l3Nodes,
      });
    }
    const l1Codes = new Set<string>();
    for (const l2 of l2Nodes) {
      collectDescendantStatusCodes(l2).forEach((x) => l1Codes.add(x));
    }
    roots.push({
      key: l1.key,
      label: l1Label,
      level: 1,
      l1Key: l1.key,
      l1Label,
      statusCode: getL1Code(l1.key),
      count: countSkusForCodes(skus, l1Codes),
      children: l2Nodes,
    });
  }

  return roots;
}

export function filterSkusByStatusNode(skus: Sku[], node: StatusTreeNode | null) {
  if (!node) return skus;
  if (node.level === 3 && node.statusCode) {
    return skus.filter((s) => normGoodsStatus(s.goodsStatus) === node.statusCode);
  }
  const codes = collectDescendantStatusCodes(node);
  return skus.filter((s) => codes.has(normGoodsStatus(s.goodsStatus)));
}

export function applyStatusSkuLocalQuery(skus: Sku[], q: StatusSkuLocalQuery) {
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
      if (!(s.brand ?? "").toLowerCase().includes(kw)) return false;
    }
    if (q.category?.trim()) {
      const cat = q.category.trim().toLowerCase();
      const l1 = (s.categoryLevel1 ?? "").toLowerCase();
      const l2 = (s.categoryLevel2 ?? "").toLowerCase();
      const l3 = (s.categoryLevel3 ?? "").toLowerCase();
      const path = [l1, l2, l3].filter(Boolean).join(" / ");
      if (!l1.includes(cat) && !l2.includes(cat) && !l3.includes(cat) && !path.includes(cat)) return false;
    }
    if (q.goodsStatus?.trim()) {
      const kw = q.goodsStatus.trim().toLowerCase();
      const code = normGoodsStatus(s.goodsStatus);
      const label = resolveStatusLabel(code).toLowerCase();
      if (!code.toLowerCase().includes(kw) && !label.includes(kw)) return false;
    }
    return true;
  });
}

export function statusNodeTitle(node: StatusTreeNode | null) {
  if (!node) return "全部";
  if (node.level === 1) return node.l1Label;
  if (node.level === 2) return `${node.l1Label} / ${node.l2Label}`;
  return `${node.l1Label} / ${node.l2Label} / ${node.l3Label}`;
}

export function findStatusTreeNode(tree: StatusTreeNode[], key: string): StatusTreeNode | undefined {
  for (const n of tree) {
    if (n.key === key) return n;
    const found = findStatusTreeNode(n.children, key);
    if (found) return found;
  }
  return undefined;
}

export function countSkusForStatusCode(skus: Sku[], statusCode: string) {
  return countSkusByStatusCode(skus, statusCode);
}
