import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import {
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Radio,
  Select,
  Space,
  Table,
  Upload,
  message,
} from "antd";
import {
  DownOutlined,
  EditOutlined,
  MinusOutlined,
  PlusOutlined,
  UpOutlined,
} from "@ant-design/icons";
import type { UploadProps } from "antd";
import FlexTableHost from "../../components/FlexTableHost";
import ResizableSplit from "../../components/ResizableSplit";
import { ExportButton, ImportButton, TemplateButton } from "../../components/ActionIconButtons";
import {
  buildAllCategoryDetailRowsFromStorage,
  CATEGORY_DETAIL_COLUMNS,
  parseCategoryDirKey,
  type CategoryDetailRow,
} from "./category-detail-rows";
import {
  ensureCategoryMetaKeys,
  loadProductCategoryMeta,
  persistProductCategoryMeta,
  touchCategoryMeta,
} from "./category-entry-meta";
import { masterApi, type Sku } from "./api";
import {
  DEFAULT_PRODUCT_CATEGORIES,
  PRODUCT_CATEGORY_CODES_KEY,
  initProductCategoryCodes,
  isBuiltinL1,
  isBuiltinL2,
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
  makeCustomL1Key,
  makeCustomL2Key,
  makeCustomL3Key,
  nextProductCategoryCode,
  persistCustomL1,
  persistCustomL2,
  persistCustomL3,
  persistHiddenL1,
  persistHiddenL2,
  persistHiddenL3,
  persistL1LabelOverrides,
  persistL2LabelOverrides,
  persistL3LabelOverrides,
  type CategoryL2Def,
  type CategoryL3Def,
} from "./product-category-constants";
import { buildCatalogTree, findTreeNode, categoryTreeDisplayCount, type CategoryTreeNode } from "./product-category-tree";
import BrandCategoryPanel, { type BrandCategoryPanelRef } from "./BrandCategoryPanel";
import { persistCodeMap } from "./master-code";

export default function ProductCategoryPage() {
  const [skus, setSkus] = useState<Sku[]>([]);

  const [customL1, setCustomL1] = useState(loadCustomL1);
  const [customL2, setCustomL2] = useState<Record<string, CategoryL2Def[]>>(loadCustomL2);
  const [customL3, setCustomL3] = useState<Record<string, CategoryL3Def[]>>(loadCustomL3);
  const [hiddenL1, setHiddenL1] = useState<Set<string>>(loadHiddenL1);
  const [hiddenL2, setHiddenL2] = useState<Set<string>>(loadHiddenL2);
  const [hiddenL3, setHiddenL3] = useState<Set<string>>(loadHiddenL3);
  const [l1LabelOverrides, setL1LabelOverrides] = useState<Record<string, string>>(loadL1LabelOverrides);
  const [l2LabelOverrides, setL2LabelOverrides] = useState<Record<string, string>>(loadL2LabelOverrides);
  const [l3LabelOverrides, setL3LabelOverrides] = useState<Record<string, string>>(loadL3LabelOverrides);

  const [selectedL1, setSelectedL1] = useState<string | null>(null);
  const [selectedL2, setSelectedL2] = useState<string | null>(null);
  const [selectedL3Key, setSelectedL3Key] = useState<string | null>(null);
  const [dirFocus, setDirFocus] = useState<"category" | "sub" | "l3">("category");
  const [expandedL1, setExpandedL1] = useState<string | null>(null);
  const [expandedL2, setExpandedL2] = useState<string | null>(null);

  const [dirModalOpen, setDirModalOpen] = useState(false);
  const [dirModalMode, setDirModalMode] = useState<"add" | "edit">("add");
  const [dirModalAddLevel, setDirModalAddLevel] = useState<"top" | "sub" | "l3">("sub");
  const [dirModalL1, setDirModalL1] = useState<string>("");
  const [dirModalL2, setDirModalL2] = useState<string | undefined>();
  const [dirModalL3, setDirModalL3] = useState<string | undefined>();
  const [dirModalLabel, setDirModalLabel] = useState("");
  const [dirModalCode, setDirModalCode] = useState("");
  const [dirModalNameEn, setDirModalNameEn] = useState("");
  const [dirModalRemark, setDirModalRemark] = useState("");
  const [catalogRevision, setCatalogRevision] = useState(0);
  const [detailSelectedKey, setDetailSelectedKey] = useState<string | null>(null);
  const brandPanelRef = useRef<BrandCategoryPanelRef>(null);

  const [categoryCodes, setCategoryCodes] = useState<Record<string, string>>(() =>
    initProductCategoryCodes(loadCustomL1(), loadCustomL2(), loadCustomL3()),
  );

  const bumpCatalog = useCallback(() => setCatalogRevision((v) => v + 1), []);

  const allDetailRows = useMemo(
    () => buildAllCategoryDetailRowsFromStorage(),
    [catalogRevision, categoryCodes, customL1, customL2, customL3, hiddenL1, hiddenL2, hiddenL3, l1LabelOverrides, l2LabelOverrides, l3LabelOverrides],
  );

  const allL1 = useMemo(
    () => [
      ...DEFAULT_PRODUCT_CATEGORIES.filter((c) => !hiddenL1.has(c.key)),
      ...customL1.filter((c) => !hiddenL1.has(c.key)),
    ],
    [customL1, hiddenL1],
  );

  const getL1Label = useCallback(
    (key: string) => {
      const o = l1LabelOverrides[key];
      if (o) return o;
      const c = allL1.find((x) => x.key === key) ?? DEFAULT_PRODUCT_CATEGORIES.find((x) => x.key === key);
      return c?.label ?? key;
    },
    [l1LabelOverrides, allL1],
  );

  const subsForL1 = useCallback(
    (l1Key: string) => {
      const builtin = DEFAULT_PRODUCT_CATEGORIES.find((c) => c.key === l1Key)?.children ?? [];
      const custom = customL2[l1Key] ?? [];
      return [
        ...builtin.filter((s) => !hiddenL2.has(l2DirKey(l1Key, s.key))),
        ...custom.filter((s) => !hiddenL2.has(l2DirKey(l1Key, s.key))),
      ];
    },
    [customL2, hiddenL2],
  );

  const getL2Label = useCallback(
    (l1Key: string, l2Key: string) => {
      const o = l2LabelOverrides[l2DirKey(l1Key, l2Key)];
      if (o) return o;
      const s = subsForL1(l1Key).find((x) => x.key === l2Key);
      return s?.label ?? l2Key;
    },
    [l2LabelOverrides, subsForL1],
  );

  const l3ForL2 = useCallback(
    (l1Key: string, l2Key: string) => {
      const bucket = l3BucketKey(l1Key, l2Key);
      return (customL3[bucket] ?? []).filter((l3) => !hiddenL3.has(l3DirKey(l1Key, l2Key, l3.key)));
    },
    [customL3, hiddenL3],
  );

  const getL3Label = useCallback(
    (l1Key: string, l2Key: string, l3Key: string) => {
      const o = l3LabelOverrides[l3DirKey(l1Key, l2Key, l3Key)];
      if (o) return o;
      const l3 = l3ForL2(l1Key, l2Key).find((x) => x.key === l3Key);
      return l3?.label ?? l3Key;
    },
    [l3LabelOverrides, l3ForL2],
  );

  const saveProductMeta = useCallback(
    (dirKey: string, patch?: { nameEn?: string; remark?: string; isNew?: boolean }) => {
      const map = loadProductCategoryMeta();
      map[dirKey] = touchCategoryMeta(patch?.isNew ? undefined : map[dirKey], {
        nameEn: patch?.nameEn,
        remark: patch?.remark,
      });
      persistProductCategoryMeta(map);
      bumpCatalog();
    },
    [bumpCatalog],
  );

  useEffect(() => {
    const keys: string[] = [];
    for (const l1 of allL1) {
      keys.push(l1.key);
      for (const l2 of subsForL1(l1.key)) {
        keys.push(l2DirKey(l1.key, l2.key));
        for (const l3 of l3ForL2(l1.key, l2.key)) {
          keys.push(l3DirKey(l1.key, l2.key, l3.key));
        }
      }
    }
    ensureCategoryMetaKeys(keys, loadProductCategoryMeta, persistProductCategoryMeta);
  }, [allL1, subsForL1, l3ForL2]);

  const categoryTree = useMemo(
    () =>
      buildCatalogTree(skus, {
        allL1,
        getL1Label,
        getL2Label,
        getL3Label,
        subsForL1,
        l3ForL2,
        hiddenL3,
      }),
    [skus, allL1, getL1Label, getL2Label, getL3Label, subsForL1, l3ForL2, hiddenL3],
  );

  const selectedNode = useMemo(() => {
    if (selectedL3Key) return findTreeNode(categoryTree, selectedL3Key) ?? null;
    if (selectedL2 && selectedL1) return findTreeNode(categoryTree, `${selectedL1}|${selectedL2}`) ?? null;
    if (selectedL1) return findTreeNode(categoryTree, selectedL1) ?? null;
    return null;
  }, [categoryTree, selectedL1, selectedL2, selectedL3Key]);

  useEffect(() => {
    masterApi.listSkus().then((res) => setSkus(res.data)).catch(() => setSkus([]));
  }, []);

  useEffect(() => {
    setCategoryCodes(initProductCategoryCodes(customL1, customL2, customL3));
  }, [customL1, customL2, customL3]);

  const getDirCode = useCallback(
    (dirKey: string) => categoryCodes[dirKey] ?? "",
    [categoryCodes],
  );

  function countSkusForL1(l1Key: string) {
    const label = getL1Label(l1Key);
    return skus.filter((s) => (s.categoryLevel1?.trim() || "(未分类)") === label).length;
  }

  function countSkusForL2(l1Key: string, l2Key: string) {
    const l1 = getL1Label(l1Key);
    const l2 = getL2Label(l1Key, l2Key);
    return skus.filter(
      (s) =>
        (s.categoryLevel1?.trim() || "(未分类)") === l1 &&
        s.categoryLevel2?.trim() === l2,
    ).length;
  }

  function countSkusForL3(l1Key: string, l2Key: string, l3Label: string) {
    const l1 = getL1Label(l1Key);
    const l2 = getL2Label(l1Key, l2Key);
    return skus.filter(
      (s) =>
        (s.categoryLevel1?.trim() || "(未分类)") === l1 &&
        s.categoryLevel2?.trim() === l2 &&
        s.categoryLevel3?.trim() === l3Label,
    ).length;
  }

  function l2ExpandKey(l1Key: string, l2Key: string) {
    return `${l1Key}|${l2Key}`;
  }

  function clearProductSelection() {
    setSelectedL1(null);
    setSelectedL2(null);
    setSelectedL3Key(null);
    setDirFocus("category");
    setExpandedL1(null);
    setExpandedL2(null);
  }

  function handleL1Click(key: string) {
    if (selectedL1 === key && !selectedL2 && !selectedL3Key && dirFocus === "category") {
      clearProductSelection();
      return;
    }
    setSelectedL1(key);
    setSelectedL2(null);
    setSelectedL3Key(null);
    setExpandedL1(key);
    setExpandedL2(null);
    setDirFocus("category");
  }

  function handleL2Click(l1Key: string, l2Key: string) {
    if (selectedL2 === l2Key && selectedL1 === l1Key && !selectedL3Key && dirFocus === "sub") {
      setSelectedL2(null);
      setSelectedL3Key(null);
      setExpandedL2(null);
      setDirFocus("category");
      return;
    }
    setSelectedL1(l1Key);
    setSelectedL2(l2Key);
    setSelectedL3Key(null);
    setExpandedL1(l1Key);
    setExpandedL2(l2ExpandKey(l1Key, l2Key));
    setDirFocus("sub");
  }

  function handleL3Click(node: CategoryTreeNode) {
    if (selectedL3Key === node.key && dirFocus === "l3") {
      setSelectedL3Key(null);
      setExpandedL2(null);
      setDirFocus("sub");
      return;
    }
    setSelectedL1(node.l1Key);
    setSelectedL2(node.l2Key ?? null);
    setSelectedL3Key(node.key);
    setExpandedL1(node.l1Key);
    if (node.l2Key) setExpandedL2(l2ExpandKey(node.l1Key, node.l2Key));
    setDirFocus("l3");
  }

  function toggleExpandL1(key: string, e: MouseEvent) {
    e.stopPropagation();
    setExpandedL1((prev) => (prev === key ? null : key));
  }

  function toggleExpandL2(l1Key: string, l2Key: string, e: MouseEvent) {
    e.stopPropagation();
    const k = l2ExpandKey(l1Key, l2Key);
    setExpandedL2((prev) => (prev === k ? null : k));
  }

  function openAddDirectory() {
    setDirModalMode("add");
    setDirModalL2(undefined);
    setDirModalL3(undefined);
    setDirModalLabel("");
    setDirModalNameEn("");
    setDirModalRemark("");
    setDirModalCode(nextProductCategoryCode(categoryCodes));
    if (!selectedL1) {
      setDirModalAddLevel("top");
    } else if (!selectedL2 || dirFocus === "category") {
      setDirModalAddLevel("sub");
      setDirModalL1(selectedL1);
    } else {
      setDirModalAddLevel("l3");
      setDirModalL1(selectedL1);
      setDirModalL2(selectedL2 ?? undefined);
    }
    setDirModalOpen(true);
  }

  function openEditDirectory() {
    if (!selectedL1) return;
    setDirModalMode("edit");
    setDirModalCode("");
    if (dirFocus === "l3" && selectedL3Key && selectedL2) {
      const node = findTreeNode(categoryTree, selectedL3Key);
      if (node?.l3Key) {
        setDirModalL1(selectedL1);
        setDirModalL2(selectedL2);
        setDirModalL3(node.l3Key);
        setDirModalLabel(node.label);
        setDirModalCode(getDirCode(l3DirKey(selectedL1, selectedL2, node.l3Key)));
      } else {
        setDirModalL1(selectedL1);
        setDirModalL2(selectedL2);
        setDirModalL3(undefined);
        setDirModalLabel(node?.label ?? "");
        setDirModalCode("");
      }
      const dkL3 =
        node?.l3Key && selectedL2
          ? l3DirKey(selectedL1, selectedL2, node.l3Key)
          : dirModalL1;
      const metaL3 = loadProductCategoryMeta();
      setDirModalNameEn(metaL3[dkL3]?.nameEn ?? "");
      setDirModalRemark(metaL3[dkL3]?.remark ?? "");
      setDirModalOpen(true);
      return;
    }
    if (dirFocus === "sub" && selectedL2) {
      setDirModalL1(selectedL1);
      setDirModalL2(selectedL2);
      setDirModalL3(undefined);
      setDirModalLabel(getL2Label(selectedL1, selectedL2));
      setDirModalCode(getDirCode(l2DirKey(selectedL1, selectedL2)));
    } else {
      setDirModalL2(undefined);
      setDirModalL3(undefined);
      setDirModalLabel(getL1Label(selectedL1));
      setDirModalCode(getDirCode(selectedL1));
    }
    const meta = loadProductCategoryMeta();
    const dk =
      dirModalL3 && dirModalL2
        ? l3DirKey(dirModalL1, dirModalL2, dirModalL3)
        : dirModalL2
          ? l2DirKey(dirModalL1, dirModalL2)
          : dirModalL1;
    setDirModalNameEn(meta[dk]?.nameEn ?? "");
    setDirModalRemark(meta[dk]?.remark ?? "");
    setDirModalOpen(true);
  }

  const openEditDetailRow = useCallback((row: CategoryDetailRow) => {
    if (row.catalog === "brand") {
      brandPanelRef.current?.openEditDetailRow(row);
      return;
    }
    const { l1Key, l2Key, l3Key } = parseCategoryDirKey(row.dirKey, row.level);
    setDirModalMode("edit");
    setDirModalL1(l1Key);
    setDirModalL2(l2Key);
    setDirModalL3(l3Key);
    setDirModalLabel(row.nameCn);
    setDirModalCode(row.categoryCode);
    const meta = loadProductCategoryMeta();
    setDirModalNameEn(meta[row.dirKey]?.nameEn ?? row.nameEn);
    setDirModalRemark(meta[row.dirKey]?.remark ?? row.remark);
    setDirModalOpen(true);
  }, []);

  const detailColumns = useMemo(
    () =>
      CATEGORY_DETAIL_COLUMNS.map((col) =>
        col.dataIndex === "nameCn"
          ? {
              ...col,
              render: (text: string, row: CategoryDetailRow) => (
                <span
                  className="category-detail-name-cell"
                  style={{ cursor: "pointer" }}
                  title="双击编辑"
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    openEditDetailRow(row);
                  }}
                >
                  {text}
                </span>
              ),
            }
          : col,
      ),
    [openEditDetailRow],
  );

  const openEditSelectedDetailRow = useCallback(() => {
    const row = allDetailRows.find((r) => r.rowKey === detailSelectedKey);
    if (!row) {
      message.warning("请先选择一行");
      return;
    }
    openEditDetailRow(row);
  }, [allDetailRows, detailSelectedKey, openEditDetailRow]);

  function onAddLevelChange(level: "top" | "sub" | "l3") {
    setDirModalAddLevel(level);
    setDirModalCode(nextProductCategoryCode(categoryCodes));
    if (level === "top") {
      setDirModalL1("");
      setDirModalL2(undefined);
    } else if (level === "sub") {
      setDirModalL1(selectedL1 ?? dirModalL1);
      setDirModalL2(undefined);
    } else {
      setDirModalL1(selectedL1 ?? dirModalL1);
      setDirModalL2(selectedL2 ?? dirModalL2);
    }
  }

  function saveDirectoryModal() {
    const label = dirModalLabel.trim();
    if (!label) {
      message.warning("请输入目录名称");
      return;
    }
    if (dirModalMode === "add") {
      const code = dirModalCode.trim();
      if (!code) {
        message.warning("分类编码未生成");
        return;
      }
      if (dirModalAddLevel === "top") {
        const key = makeCustomL1Key(label);
        const next = [...customL1, { key, label, code, children: [] }];
        setCustomL1(next);
        persistCustomL1(next);
        setCustomL2({ ...customL2, [key]: [] });
        persistCustomL2({ ...customL2, [key]: [] });
        const codeMap = { ...categoryCodes, [key]: code };
        setCategoryCodes(codeMap);
        persistCodeMap(PRODUCT_CATEGORY_CODES_KEY, codeMap);
        saveProductMeta(key, { nameEn: dirModalNameEn.trim(), remark: dirModalRemark.trim(), isNew: true });
        handleL1Click(key);
        message.success("一级分类已添加");
      } else if (dirModalAddLevel === "sub") {
        if (!dirModalL1) {
          message.warning("请选择所属一级分类");
          return;
        }
        const key = makeCustomL2Key(label);
        const next = { ...customL2, [dirModalL1]: [...(customL2[dirModalL1] ?? []), { key, label, code }] };
        setCustomL2(next);
        persistCustomL2(next);
        const codeMap = { ...categoryCodes, [l2DirKey(dirModalL1, key)]: code };
        setCategoryCodes(codeMap);
        persistCodeMap(PRODUCT_CATEGORY_CODES_KEY, codeMap);
        saveProductMeta(l2DirKey(dirModalL1, key), {
          nameEn: dirModalNameEn.trim(),
          remark: dirModalRemark.trim(),
          isNew: true,
        });
        handleL2Click(dirModalL1, key);
        message.success("二级分类已添加");
      } else if (dirModalL2) {
        const key = makeCustomL3Key(label);
        const bucket = l3BucketKey(dirModalL1, dirModalL2);
        const next = { ...customL3, [bucket]: [...(customL3[bucket] ?? []), { key, label, code }] };
        setCustomL3(next);
        persistCustomL3(next);
        const codeMap = { ...categoryCodes, [l3DirKey(dirModalL1, dirModalL2, key)]: code };
        setCategoryCodes(codeMap);
        persistCodeMap(PRODUCT_CATEGORY_CODES_KEY, codeMap);
        setSelectedL1(dirModalL1);
        setSelectedL2(dirModalL2);
        setExpandedL1(dirModalL1);
        setExpandedL2(l2ExpandKey(dirModalL1, dirModalL2));
        setSelectedL3Key(`${dirModalL1}|${dirModalL2}|${key}`);
        setDirFocus("l3");
        saveProductMeta(l3DirKey(dirModalL1, dirModalL2, key), {
          nameEn: dirModalNameEn.trim(),
          remark: dirModalRemark.trim(),
          isNew: true,
        });
        message.success("三级分类已添加");
      }
    } else if (dirModalL3 && dirModalL2) {
      const bucket = l3BucketKey(dirModalL1, dirModalL2);
      const next = {
        ...customL3,
        [bucket]: (customL3[bucket] ?? []).map((s) => (s.key === dirModalL3 ? { ...s, label } : s)),
      };
      setCustomL3(next);
      persistCustomL3(next);
      saveProductMeta(l3DirKey(dirModalL1, dirModalL2, dirModalL3), {
        nameEn: dirModalNameEn.trim(),
        remark: dirModalRemark.trim(),
      });
      message.success("三级分类名称已更新");
    } else if (dirModalL2) {
      if (isBuiltinL2(dirModalL1, dirModalL2)) {
        const next = { ...l2LabelOverrides, [l2DirKey(dirModalL1, dirModalL2)]: label };
        setL2LabelOverrides(next);
        persistL2LabelOverrides(next);
      } else {
        const next = {
          ...customL2,
          [dirModalL1]: (customL2[dirModalL1] ?? []).map((s) =>
            s.key === dirModalL2 ? { ...s, label } : s,
          ),
        };
        setCustomL2(next);
        persistCustomL2(next);
      }
      saveProductMeta(l2DirKey(dirModalL1, dirModalL2), {
        nameEn: dirModalNameEn.trim(),
        remark: dirModalRemark.trim(),
      });
      message.success("二级分类名称已更新");
    } else {
      if (isBuiltinL1(dirModalL1)) {
        const next = { ...l1LabelOverrides, [dirModalL1]: label };
        setL1LabelOverrides(next);
        persistL1LabelOverrides(next);
      } else {
        const next = customL1.map((c) => (c.key === dirModalL1 ? { ...c, label } : c));
        setCustomL1(next);
        persistCustomL1(next);
      }
      saveProductMeta(dirModalL1, { nameEn: dirModalNameEn.trim(), remark: dirModalRemark.trim() });
      message.success("一级分类名称已更新");
    }
    bumpCatalog();
    setDirModalOpen(false);
  }

  async function tryDeleteDirectory() {
    if (!selectedL1) return;
    if (dirFocus === "l3" && selectedL3Key && selectedL2) {
      const node = findTreeNode(categoryTree, selectedL3Key);
      if (!node) return;
      const l3Label = node.l3Label ?? node.label;
      const n = countSkusForL3(selectedL1, selectedL2, l3Label);
      if (n > 0) {
        message.warning("请先清空该三级分类下的 SKU 数据，再删除此目录");
        return;
      }
      if (node.l3Key) {
        const bucket = l3BucketKey(selectedL1, selectedL2);
        const next = {
          ...customL3,
          [bucket]: (customL3[bucket] ?? []).filter((s) => s.key !== node.l3Key),
        };
        setCustomL3(next);
        persistCustomL3(next);
      } else {
        const skuKey = `sku:${l3Label}`;
        const next = new Set(hiddenL3);
        next.add(l3DirKey(selectedL1, selectedL2, skuKey));
        setHiddenL3(next);
        persistHiddenL3(next);
      }
      setSelectedL3Key(null);
      setExpandedL2(null);
      setDirFocus("sub");
      bumpCatalog();
      message.success("三级分类已删除");
      return;
    }
    if (dirFocus === "sub" && selectedL2) {
      const n = countSkusForL2(selectedL1, selectedL2);
      if (n > 0) {
        message.warning("请先清空该二级分类下的 SKU 数据，再删除此目录");
        return;
      }
      if (isBuiltinL2(selectedL1, selectedL2)) {
        const next = new Set(hiddenL2);
        next.add(l2DirKey(selectedL1, selectedL2));
        setHiddenL2(next);
        persistHiddenL2(next);
      } else {
        const next = { ...customL2, [selectedL1]: (customL2[selectedL1] ?? []).filter((s) => s.key !== selectedL2) };
        setCustomL2(next);
        persistCustomL2(next);
      }
      const l2Bucket = l3BucketKey(selectedL1, selectedL2);
      if (customL3[l2Bucket]?.length) {
        const nextL3 = { ...customL3 };
        delete nextL3[l2Bucket];
        setCustomL3(nextL3);
        persistCustomL3(nextL3);
      }
      setSelectedL2(null);
      setSelectedL3Key(null);
      setExpandedL2(null);
      setDirFocus("category");
      bumpCatalog();
      message.success("二级分类已删除");
      return;
    }
    const total = countSkusForL1(selectedL1);
    if (total > 0) {
      message.warning("请先清空该一级分类下所有 SKU 数据，再删除此目录");
      return;
    }
    for (const sub of subsForL1(selectedL1)) {
      if (countSkusForL2(selectedL1, sub.key) > 0) {
        message.warning(`请先清空「${getL2Label(selectedL1, sub.key)}」下的 SKU 数据`);
        return;
      }
    }
    if (isBuiltinL1(selectedL1)) {
      const next = new Set(hiddenL1);
      next.add(selectedL1);
      setHiddenL1(next);
      persistHiddenL1(next);
    } else {
      const nextL1 = customL1.filter((c) => c.key !== selectedL1);
      setCustomL1(nextL1);
      persistCustomL1(nextL1);
      const nextL2 = { ...customL2 };
      delete nextL2[selectedL1];
      setCustomL2(nextL2);
      persistCustomL2(nextL2);
    }
    const codeMap = { ...categoryCodes };
    delete codeMap[selectedL1];
    for (const sub of subsForL1(selectedL1)) {
      delete codeMap[l2DirKey(selectedL1, sub.key)];
      for (const l3 of l3ForL2(selectedL1, sub.key)) {
        delete codeMap[l3DirKey(selectedL1, sub.key, l3.key)];
      }
    }
    setCategoryCodes(codeMap);
    persistCodeMap(PRODUCT_CATEGORY_CODES_KEY, codeMap);
    const meta = loadProductCategoryMeta();
    for (const k of Object.keys(meta)) {
      if (k === selectedL1 || k.startsWith(`${selectedL1}:`)) delete meta[k];
    }
    persistProductCategoryMeta(meta);
    bumpCatalog();
    clearProductSelection();
    message.success("一级分类已删除");
  }

  function downloadTemplate() {
    const header = ["分类编码", "一级分类", "二级分类", "三级分类"];
    const lines = DEFAULT_PRODUCT_CATEGORIES.flatMap((l1) =>
      l1.children.map((l2) => {
        const codeL1 = getDirCode(l1.key);
        const codeL2 = getDirCode(l2DirKey(l1.key, l2.key));
        return [codeL1, l1.label, l2.label, ""].map((c) => `"${c.replace(/"/g, '""')}"`).join(",");
      }),
    );
    const blob = new Blob(["\uFEFF" + [header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "product_category_template.csv";
    a.click();
  }

  async function importCategories(file: File) {
    const text = (await file.text()).replace(/^\uFEFF/, "");
    const rows = text.split(/\r?\n/).filter(Boolean);
    if (rows.length < 2) {
      message.error("文件无有效数据");
      return;
    }
    let added = 0;
    const nextCustomL1 = [...customL1];
    const nextCustomL2 = { ...customL2 };
    const nextCustomL3 = { ...customL3 };
    for (const line of rows.slice(1)) {
      const cols = line.match(/("([^"]|"")*"|[^,]+)/g)?.map((c) => c.replace(/^"|"$/g, "").replace(/""/g, '"').trim()) ?? [];
      const [l1Label, l2Label, l3Label] = cols;
      if (!l1Label?.trim()) continue;
      let l1 = [...DEFAULT_PRODUCT_CATEGORIES, ...nextCustomL1].find((c) => c.label === l1Label.trim());
      if (!l1) {
        const key = makeCustomL1Key(l1Label);
        l1 = { key, label: l1Label.trim(), children: [] };
        nextCustomL1.push(l1);
        nextCustomL2[key] = [];
        added++;
      }
      let l2Key: string | undefined;
      if (l2Label?.trim()) {
        const subs = [...(DEFAULT_PRODUCT_CATEGORIES.find((c) => c.key === l1!.key)?.children ?? []), ...(nextCustomL2[l1.key] ?? [])];
        let l2 = subs.find((s) => s.label === l2Label.trim());
        if (!l2) {
          const key = makeCustomL2Key(l2Label);
          l2 = { key, label: l2Label.trim() };
          nextCustomL2[l1.key] = [...(nextCustomL2[l1.key] ?? []), l2];
          added++;
        }
        l2Key = l2.key;
      }
      if (l3Label?.trim() && l2Key) {
        const bucket = l3BucketKey(l1.key, l2Key);
        const l3List = nextCustomL3[bucket] ?? [];
        if (!l3List.some((s) => s.label === l3Label.trim())) {
          nextCustomL3[bucket] = [...l3List, { key: makeCustomL3Key(l3Label), label: l3Label.trim() }];
          added++;
        }
      }
    }
    setCustomL1(nextCustomL1);
    setCustomL2(nextCustomL2);
    setCustomL3(nextCustomL3);
    persistCustomL1(nextCustomL1);
    persistCustomL2(nextCustomL2);
    persistCustomL3(nextCustomL3);
    message.success(`导入完成，新增 ${added} 项`);
  }

  function exportCategoryCsv() {
    const header = ["分类编码", "一级分类", "二级分类", "三级分类"];
    const lines: string[] = [];
    for (const l1 of allL1) {
      const l1Label = getL1Label(l1.key);
      const code1 = getDirCode(l1.key);
      lines.push([code1, l1Label, "", ""].map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","));
      for (const l2 of subsForL1(l1.key)) {
        const l2Label = getL2Label(l1.key, l2.key);
        const code2 = getDirCode(l2DirKey(l1.key, l2.key));
        lines.push([code2, l1Label, l2Label, ""].map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","));
        for (const l3 of l3ForL2(l1.key, l2.key)) {
          const l3Label = getL3Label(l1.key, l2.key, l3.key);
          const code3 = getDirCode(l3DirKey(l1.key, l2.key, l3.key));
          lines.push([code3, l1Label, l2Label, l3Label].map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","));
        }
      }
    }
    const blob = new Blob(["\uFEFF" + [header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `product_categories_${Date.now()}.csv`;
    a.click();
  }

  const importProps: UploadProps = {
    accept: ".csv,.txt",
    showUploadList: false,
    beforeUpload: async (file) => {
      await importCategories(file);
      return false;
    },
  };

  function renderDirListToolbar() {
    const hasSelection = selectedL1 !== null;
    const isSub = dirFocus === "sub" && !!selectedL2;
    const isL3 = dirFocus === "l3" && !!selectedL3Key;
    const addTitle = !selectedL1
      ? "新建一级分类"
      : !selectedL2 || dirFocus === "category"
        ? "新建二级分类"
        : "新建三级分类";
    const deleteTitle = isL3
      ? "确认删除该三级分类？需先清空其下 SKU 数据"
      : isSub
        ? "确认删除该二级分类？需先清空其下 SKU 数据"
        : "确认删除该一级分类？需先清空其下所有 SKU 数据";
    const editTitle = isL3 ? "编辑三级分类" : isSub ? "编辑二级分类" : "编辑一级分类";
    return (
      <Space size={2} onClick={(e) => e.stopPropagation()}>
        <Button type="text" size="small" icon={<PlusOutlined />} title={addTitle} onClick={openAddDirectory} />
        <Button
          type="text"
          size="small"
          icon={<EditOutlined />}
          title={editTitle}
          disabled={!hasSelection || (isL3 && !findTreeNode(categoryTree, selectedL3Key!)?.l3Key)}
          onClick={openEditDirectory}
        />
        <Popconfirm title={deleteTitle} disabled={!hasSelection} onConfirm={tryDeleteDirectory}>
          <Button type="text" size="small" icon={<MinusOutlined />} title="删除目录" danger disabled={!hasSelection} />
        </Popconfirm>
      </Space>
    );
  }

  function treeNodeLabel(node: CategoryTreeNode) {
    const count =
      node.level === 3
        ? node.count
        : categoryTreeDisplayCount(node);
    return `${node.label}（${count}）`;
  }

  function exportDetailCsv() {
    if (!allDetailRows.length) {
      message.warning("无数据可导出");
      return;
    }
    const header = CATEGORY_DETAIL_COLUMNS.map((c) => c.title as string);
    const lines = allDetailRows.map((r) =>
      [
        r.categoryCode,
        r.nameCn,
        r.nameEn,
        r.maintType,
        r.remark,
        r.createdBy,
        r.createdById,
        r.createdAt,
        r.updatedBy,
        r.updatedById,
        r.updatedAt,
      ].map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","),
    );
    const blob = new Blob(["\uFEFF" + [header.join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `category_detail_${Date.now()}.csv`;
    a.click();
  }


  function renderL3Node(node: CategoryTreeNode) {
    const isSelected = selectedL3Key === node.key;
    const dirKey = node.l3Key && node.l2Key ? l3DirKey(node.l1Key, node.l2Key, node.l3Key) : node.key;
    return (
      <div
        key={node.key}
        className={`unit-tree-sub${isSelected ? " active" : ""}`}
        style={{ paddingLeft: 48 }}
        onClick={() => handleL3Click(node)}
      >
        {treeNodeLabel(node)}
      </div>
    );
  }

  function renderL2Node(l1Key: string, node: CategoryTreeNode) {
    const l2Key = node.l2Key!;
    const isSelected = selectedL1 === l1Key && selectedL2 === l2Key && dirFocus === "sub" && !selectedL3Key;
    const hasL3 = node.children.length > 0;
    const isL2Expanded = expandedL2 === l2ExpandKey(l1Key, l2Key);
    const showToggle = hasL3 || isL2Expanded;
    return (
      <div key={node.key} className="unit-tree-group">
        <div
          className={`unit-tree-sub${isSelected ? " active" : ""}`}
          style={{ paddingLeft: 28 }}
          onClick={() => handleL2Click(l1Key, l2Key)}
        >
          <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
            {treeNodeLabel(node)}
          </span>
          {showToggle ? (
            <Button
              type="text"
              size="small"
              className="unit-tree-toggle"
              icon={isL2Expanded ? <UpOutlined /> : <DownOutlined />}
              title={isL2Expanded ? "收起" : "展开"}
              onClick={(e) => toggleExpandL2(l1Key, l2Key, e)}
            />
          ) : (
            <span className="unit-tree-toggle-placeholder" />
          )}
        </div>
        {isL2Expanded && hasL3 && (
          <div className="unit-tree-subs">{node.children.map((n) => renderL3Node(n))}</div>
        )}
      </div>
    );
  }

  function renderL1Node(node: CategoryTreeNode) {
    const isSelected = selectedL1 === node.l1Key && !selectedL2 && !selectedL3Key && dirFocus === "category";
    const isExpanded = expandedL1 === node.l1Key;
    return (
      <div key={node.key} className="unit-tree-group">
        <div
          className={`unit-tree-category${isSelected ? " active" : ""}`}
          onClick={() => handleL1Click(node.l1Key)}
        >
          <Radio
            checked={selectedL1 === node.l1Key}
            className="unit-tree-category-radio"
            onClick={(e) => {
              e.stopPropagation();
              handleL1Click(node.l1Key);
            }}
          />
          <span className="unit-tree-category-label">
            {treeNodeLabel(node)}
          </span>
          <Button
            type="text"
            size="small"
            className="unit-tree-toggle"
            icon={isExpanded ? <UpOutlined /> : <DownOutlined />}
            title={isExpanded ? "收起" : "展开"}
            onClick={(e) => toggleExpandL1(node.l1Key, e)}
          />
        </div>
        {isExpanded && (
          <div className="unit-tree-subs">
            {node.children.map((l2) => renderL2Node(node.l1Key, l2))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="sku-page">
      <div className="sku-query-toolbar">
        <div className="sku-query-toolbar-left">
          <span className="sku-query-toolbar-title">商品分类 / 品牌分类</span>
        </div>
        <Space wrap size={8}>
          <TemplateButton title="模板" onClick={downloadTemplate} />
          <Upload {...importProps}><ImportButton title="导入" /></Upload>
          <ExportButton title="导出" onClick={exportCategoryCsv} />
        </Space>
      </div>

      <div className="sku-work-area">
        <ResizableSplit
          className="resizable-split-fill"
          defaultLeftPct={32}
          minLeftPx={260}
          minRightPx={400}
          left={
            <ResizableSplit
              direction="vertical"
              className="category-dual-split"
              defaultLeftPct={55}
              minLeftPx={100}
              minRightPx={100}
              left={
                <Card
                  className="panel-fill-card category-dual-pane-card"
                  title="商品分类"
                  size="small"
                  extra={renderDirListToolbar()}
                  styles={{
                    body: {
                      padding: "8px 12px",
                      flex: 1,
                      minHeight: 0,
                      display: "flex",
                      flexDirection: "column",
                      overflow: "hidden",
                    },
                  }}
                >
                  <div className="unit-nav-layout">
                    <div className="unit-category-list">
                      <div className="unit-tree">{categoryTree.map((n) => renderL1Node(n))}</div>
                    </div>
                  </div>
                </Card>
              }
              right={
                <BrandCategoryPanel
                  ref={brandPanelRef}
                  skus={skus}
                  onActivate={clearProductSelection}
                  onCatalogChange={bumpCatalog}
                />
              }
            />
          }
          right={
            <Card
              className="panel-fill-card category-dual-pane-card"
              title="分类明细"
              size="small"
              extra={
                <Space size={8}>
                  <Button
                    type="text"
                    size="small"
                    icon={<EditOutlined />}
                    title="编辑选中行"
                    disabled={!detailSelectedKey}
                    onClick={openEditSelectedDetailRow}
                  />
                  <ExportButton title="导出明细" onClick={exportDetailCsv} />
                </Space>
              }
              styles={{
                body: {
                  padding: "8px 12px",
                  flex: 1,
                  minHeight: 0,
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                },
              }}
            >
              <FlexTableHost>
                {(scrollY) => (
                  <Table<CategoryDetailRow>
                    rowKey="rowKey"
                    size="small"
                    dataSource={allDetailRows}
                    pagination={{ pageSize: 50, size: "small", showSizeChanger: true }}
                    scroll={{ x: "max-content", y: scrollY }}
                    columns={detailColumns}
                    rowSelection={{
                      type: "radio",
                      selectedRowKeys: detailSelectedKey ? [detailSelectedKey] : [],
                      onChange: (keys) => setDetailSelectedKey((keys[0] as string) ?? null),
                    }}
                    onRow={(row) => ({
                      onClick: () => setDetailSelectedKey(row.rowKey),
                    })}
                  />
                )}
              </FlexTableHost>
            </Card>
          }
        />
      </div>

      <Modal
        title={
          dirModalMode === "add"
            ? dirModalAddLevel === "top"
              ? "新建一级分类"
              : dirModalAddLevel === "sub"
                ? "新建二级分类"
                : "新建三级分类"
            : dirModalL3
              ? "编辑三级分类"
              : dirModalL2
                ? "编辑二级分类"
                : "编辑一级分类"
        }
        open={dirModalOpen}
        onOk={saveDirectoryModal}
        onCancel={() => setDirModalOpen(false)}
        destroyOnClose
        okText="确定"
        cancelText="取消"
      >
        <Form layout="vertical" style={{ marginTop: 8 }}>
          {dirModalMode === "add" && (
            <Form.Item label="分类级别" required>
              <Radio.Group
                value={dirModalAddLevel}
                onChange={(e) => onAddLevelChange(e.target.value)}
              >
                <Radio value="top">一级分类</Radio>
                <Radio value="sub">二级分类</Radio>
                <Radio value="l3">三级分类</Radio>
              </Radio.Group>
            </Form.Item>
          )}
          {dirModalMode === "add" && dirModalAddLevel === "sub" && (
            <Form.Item label="所属一级分类" required>
              <Select
                value={dirModalL1 || undefined}
                placeholder="选择一级分类"
                options={allL1.map((c) => ({ value: c.key, label: getL1Label(c.key) }))}
                onChange={(v) => setDirModalL1(v)}
              />
            </Form.Item>
          )}
          {dirModalMode === "add" && dirModalAddLevel === "l3" && (
            <>
              <Form.Item label="所属一级分类" required>
                <Select
                  value={dirModalL1 || undefined}
                  placeholder="选择一级分类"
                  options={allL1.map((c) => ({ value: c.key, label: getL1Label(c.key) }))}
                  onChange={(v) => {
                    setDirModalL1(v);
                    setDirModalL2(undefined);
                  }}
                />
              </Form.Item>
              <Form.Item label="所属二级分类" required>
                <Select
                  value={dirModalL2 || undefined}
                  placeholder="选择二级分类"
                  disabled={!dirModalL1}
                  options={(dirModalL1 ? subsForL1(dirModalL1) : []).map((c) => ({
                    value: c.key,
                    label: getL2Label(dirModalL1, c.key),
                  }))}
                  onChange={(v) => setDirModalL2(v)}
                />
              </Form.Item>
            </>
          )}
          <Form.Item label="分类编码" required>
            <Input value={dirModalCode} readOnly placeholder="保存后不可修改" />
          </Form.Item>
          <Form.Item label="中文品名" required>
            <Input
              value={dirModalLabel}
              onChange={(e) => setDirModalLabel(e.target.value)}
              placeholder={
                dirModalMode === "add"
                  ? dirModalAddLevel === "top"
                    ? "如：计数类"
                    : dirModalAddLevel === "sub"
                      ? "如：涂料油漆"
                      : "如：水性漆"
                  : ""
              }
              onPressEnter={saveDirectoryModal}
            />
          </Form.Item>
          <Form.Item label="英文品名">
            <Input value={dirModalNameEn} onChange={(e) => setDirModalNameEn(e.target.value)} />
          </Form.Item>
          <Form.Item label="备注">
            <Input value={dirModalRemark} onChange={(e) => setDirModalRemark(e.target.value)} />
          </Form.Item>
          {dirModalMode === "add" && dirModalAddLevel === "sub" && (
            <div className="unit-dir-modal-hint">将添加到「{getL1Label(dirModalL1)}」下</div>
          )}
          {dirModalMode === "add" && dirModalAddLevel === "l3" && dirModalL2 && (
            <div className="unit-dir-modal-hint">
              将添加到「{getL1Label(dirModalL1)} / {getL2Label(dirModalL1, dirModalL2)}」下
            </div>
          )}
          {dirModalMode === "add" && dirModalAddLevel === "top" && (
            <div className="unit-dir-modal-hint">将与「化工类」等同级显示在分类列表中</div>
          )}
        </Form>
      </Modal>
    </div>
  );
}
