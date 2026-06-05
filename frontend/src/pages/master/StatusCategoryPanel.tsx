import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useState, type MouseEvent, type Ref } from "react";
import { Button, Card, Form, Input, InputNumber, Modal, Popconfirm, Radio, Select, Space, message } from "antd";
import { DownOutlined, EditOutlined, MinusOutlined, PlusOutlined, UpOutlined } from "@ant-design/icons";
import type { Sku } from "./api";
import {
  ensureCategoryMetaKeys,
  loadStatusCategoryMeta,
  persistStatusCategoryMeta,
  touchCategoryMeta,
} from "./category-entry-meta";
import { parseCategoryDirKey, type CategoryDetailRow } from "./category-detail-rows";
import { persistCodeMap } from "./master-code";
import {
  DEFAULT_STATUS_CATEGORIES,
  STATUS_CATEGORY_CODES_KEY,
  initStatusCategoryCodes,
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
  nextStatusCategoryCode,
  persistCustomL1,
  persistCustomL2,
  persistCustomL3,
  persistHiddenL1,
  persistHiddenL2,
  persistHiddenL3,
  persistL1LabelOverrides,
  persistL2LabelOverrides,
  persistL3LabelOverrides,
  type StatusL1Def,
  type StatusL2Def,
  type StatusL3Def,
} from "./status-category-constants";
import {
  buildStatusTree,
  collectDescendantStatusCodes,
  countSkusForStatusCode,
  findStatusTreeNode,
  normGoodsStatus,
  type StatusTreeNode,
} from "./status-category-tree";
import { isGoodsStatusCategory, translateStatusNameEn } from "./status-name-translate";
import {
  TEMPERATURE_L1_KEY,
  isTemperatureCategory,
  parseTemperaturePresetLabel,
  resolveTemperatureSpec,
} from "./status-temperature";
import { STORAGE_TYPE_OPTIONS } from "./SkuExtendedSections";

export interface StatusCategoryPanelProps {
  skus: Sku[];
  resetKey?: number;
  onActivate?: () => void;
  onCatalogChange?: () => void;
  onSelectL1?: (l1Key: string | null) => void;
}

export interface StatusCategoryPanelRef {
  openEditDetailRow: (row: CategoryDetailRow) => void;
}

function StatusCategoryPanelInner(
  {
  skus,
  resetKey = 0,
  onActivate,
  onCatalogChange,
  onSelectL1,
}: StatusCategoryPanelProps,
  ref: Ref<StatusCategoryPanelRef>,
) {
  const [customL1, setCustomL1] = useState<StatusL1Def[]>(loadCustomL1);
  const [customL2, setCustomL2] = useState<Record<string, StatusL2Def[]>>(loadCustomL2);
  const [customL3, setCustomL3] = useState<Record<string, StatusL3Def[]>>(loadCustomL3);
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
  const [dirModalStorageType, setDirModalStorageType] = useState("");
  const [dirModalTempMin, setDirModalTempMin] = useState<number | undefined>();
  const [dirModalTempMax, setDirModalTempMax] = useState<number | undefined>();

  const [categoryCodes, setCategoryCodes] = useState<Record<string, string>>(() =>
    initStatusCategoryCodes(loadCustomL1(), loadCustomL2(), loadCustomL3()),
  );

  const getDirCode = useCallback(
    (dirKey: string) => categoryCodes[dirKey] ?? "",
    [categoryCodes],
  );

  const allL1 = useMemo(
    () => [
      ...DEFAULT_STATUS_CATEGORIES.filter((c) => !hiddenL1.has(c.key)),
      ...customL1.filter((c) => !hiddenL1.has(c.key)),
    ],
    [customL1, hiddenL1],
  );

  const getL1Label = useCallback(
    (key: string) => {
      const o = l1LabelOverrides[key];
      if (o) return o;
      const c = allL1.find((x) => x.key === key) ?? DEFAULT_STATUS_CATEGORIES.find((x) => x.key === key);
      return c?.label ?? key;
    },
    [l1LabelOverrides, allL1],
  );

  const subsForL1 = useCallback(
    (l1Key: string) => {
      const builtin = DEFAULT_STATUS_CATEGORIES.find((c) => c.key === l1Key)?.children ?? [];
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

  const saveStatusMeta = useCallback(
    (dirKey: string, patch?: {
      nameEn?: string;
      remark?: string;
      storageType?: string;
      tempMin?: number;
      tempMax?: number;
      isNew?: boolean;
    }) => {
      const map = loadStatusCategoryMeta();
      map[dirKey] = touchCategoryMeta(patch?.isNew ? undefined : map[dirKey], {
        nameEn: patch?.nameEn,
        remark: patch?.remark,
        storageType: patch?.storageType,
        tempMin: patch?.tempMin,
        tempMax: patch?.tempMax,
      });
      persistStatusCategoryMeta(map);
      onCatalogChange?.();
    },
    [onCatalogChange],
  );

  useEffect(() => {
    setCategoryCodes(initStatusCategoryCodes(customL1, customL2, customL3));
  }, [customL1, customL2, customL3]);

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
    ensureCategoryMetaKeys(keys, loadStatusCategoryMeta, persistStatusCategoryMeta);
  }, [allL1, subsForL1, l3ForL2]);

  const statusTree = useMemo(
    () =>
      buildStatusTree(skus, {
        allL1,
        getL1Label,
        getL2Label,
        getL3Label,
        getL1Code: (key) => getDirCode(key),
        getL2Code: (l1, l2) => getDirCode(l2DirKey(l1, l2)),
        getL3Code: (l1, l2, l3) => getDirCode(l3DirKey(l1, l2, l3)),
        subsForL1,
        l3ForL2,
        hiddenL3,
      }),
    [skus, allL1, getL1Label, getL2Label, getL3Label, getDirCode, subsForL1, l3ForL2, hiddenL3],
  );

  function countSkusForL1(l1Key: string) {
    const node = findStatusTreeNode(statusTree, l1Key);
    if (!node) return 0;
    const codes = collectDescendantStatusCodes(node);
    return skus.filter((s) => codes.has(normGoodsStatus(s.goodsStatus))).length;
  }

  function countSkusForL2(l1Key: string, l2Key: string) {
    const node = findStatusTreeNode(statusTree, `${l1Key}|${l2Key}`);
    if (!node) return 0;
    const codes = collectDescendantStatusCodes(node);
    return skus.filter((s) => {
      const c = normGoodsStatus(s.goodsStatus);
      return c && codes.has(c);
    }).length;
  }

  function countSkusForL3(_l1Key: string, _l2Key: string, statusCode: string) {
    return countSkusForStatusCode(skus, statusCode);
  }

  function l2ExpandKey(l1Key: string, l2Key: string) {
    return `${l1Key}|${l2Key}`;
  }

  function clearSelection() {
    setSelectedL1(null);
    setSelectedL2(null);
    setSelectedL3Key(null);
    setDirFocus("category");
    setExpandedL1(null);
    setExpandedL2(null);
  }

  useEffect(() => {
    clearSelection();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- resetKey only
  }, [resetKey]);

  function handleL1Click(key: string) {
    if (selectedL1 === key && !selectedL2 && !selectedL3Key && dirFocus === "category") {
      clearSelection();
      onSelectL1?.(null);
      return;
    }
    onActivate?.();
    setSelectedL1(key);
    setSelectedL2(null);
    setSelectedL3Key(null);
    setExpandedL1(null);
    setExpandedL2(null);
    setDirFocus("category");
    onSelectL1?.(key);
  }

  function handleL2Click(l1Key: string, l2Key: string) {
    if (selectedL2 === l2Key && selectedL1 === l1Key && !selectedL3Key && dirFocus === "sub") {
      setSelectedL2(null);
      setSelectedL3Key(null);
      setExpandedL2(null);
      setDirFocus("category");
      return;
    }
    onActivate?.();
    setSelectedL1(l1Key);
    setSelectedL2(l2Key);
    setSelectedL3Key(null);
    setExpandedL1(l1Key);
    setExpandedL2(l2ExpandKey(l1Key, l2Key));
    setDirFocus("sub");
  }

  function handleL3Click(node: StatusTreeNode) {
    if (selectedL3Key === node.key && dirFocus === "l3") {
      setSelectedL3Key(null);
      setExpandedL2(null);
      setDirFocus("sub");
      return;
    }
    onActivate?.();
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

  function treeNodeLabel(label: string, count: number) {
    return `${label}（${count}）`;
  }

  function onAddLevelChange(level: "top" | "sub" | "l3") {
    setDirModalAddLevel(level);
    setDirModalCode(nextStatusCategoryCode(categoryCodes));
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

  function openAddDirectory() {
    setDirModalMode("add");
    setDirModalL2(undefined);
    setDirModalL3(undefined);
    setDirModalLabel("");
    setDirModalNameEn("");
    setDirModalRemark("");
    setDirModalStorageType("");
    setDirModalTempMin(undefined);
    setDirModalTempMax(undefined);
    setDirModalCode(nextStatusCategoryCode(categoryCodes));
    if (!selectedL1) {
      setDirModalAddLevel("top");
    } else {
      setDirModalAddLevel("sub");
      setDirModalL1(selectedL1);
    }
    setDirModalOpen(true);
  }

  function openEditDetailRow(row: CategoryDetailRow) {
    const { l1Key, l2Key, l3Key } = parseCategoryDirKey(row.dirKey, row.level);
    setDirModalMode("edit");
    setDirModalL1(l1Key);
    setDirModalL2(l2Key);
    setDirModalL3(l3Key);
    setDirModalLabel(row.nameCn);
    setDirModalCode(row.categoryCode);
    const meta = loadStatusCategoryMeta();
    const spec = resolveTemperatureSpec(row.dirKey, row.nameCn, meta[row.dirKey]);
    setDirModalNameEn(meta[row.dirKey]?.nameEn ?? row.nameEn);
    setDirModalRemark(meta[row.dirKey]?.remark ?? row.remark);
    setDirModalStorageType(spec.storageType);
    setDirModalTempMin(spec.tempMin);
    setDirModalTempMax(spec.tempMax);
    setDirModalOpen(true);
  }

  useImperativeHandle(ref, () => ({ openEditDetailRow }), []);

  function openEditDirectory() {
    if (!selectedL1) return;
    setDirModalMode("edit");
    setDirModalCode("");
    if (dirFocus === "l3" && selectedL3Key && selectedL2) {
      const node = findStatusTreeNode(statusTree, selectedL3Key);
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
        setDirModalCode(node?.statusCode ?? "");
      }
      const metaL3 = loadStatusCategoryMeta();
      const dkL3 =
        node?.l3Key && selectedL2 ? l3DirKey(selectedL1, selectedL2, node.l3Key) : selectedL1;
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
    const meta = loadStatusCategoryMeta();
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

  function buildTemperatureDisplayName(
    storageType: string,
    tempMin?: number,
    tempMax?: number,
  ): string {
    if (tempMin != null && tempMax != null) {
      return `${storageType}(${tempMin}-${tempMax}℃)`;
    }
    if (tempMax != null && tempMin == null) {
      return `${storageType}(${tempMax}℃以下)`;
    }
    return storageType;
  }

  function temperatureMetaPatch() {
    if (!isTemperatureCategory(dirModalL1 || selectedL1 || "")) return {};
    return {
      storageType: dirModalStorageType.trim(),
      tempMin: dirModalTempMin,
      tempMax: dirModalTempMax,
    };
  }

  function saveDirectoryModal() {
    let label = dirModalLabel.trim();
    if (isTemperatureCategory(dirModalL1 || selectedL1 || "")) {
      if (!dirModalStorageType.trim()) {
        message.warning("请选择温藏类型");
        return;
      }
      if (!label) {
        label = buildTemperatureDisplayName(
          dirModalStorageType.trim(),
          dirModalTempMin,
          dirModalTempMax,
        );
        setDirModalLabel(label);
      }
    }
    if (!label) {
      message.warning("请输入目录名称");
      return;
    }
    if (dirModalMode === "add") {
      const code = dirModalCode.trim();
      if (!code) {
        message.warning("状态编码未生成");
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
        persistCodeMap(STATUS_CATEGORY_CODES_KEY, codeMap);
        saveStatusMeta(key, { nameEn: dirModalNameEn.trim(), remark: dirModalRemark.trim(), isNew: true });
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
        persistCodeMap(STATUS_CATEGORY_CODES_KEY, codeMap);
        const resolvedNameEn = isGoodsStatusCategory(dirModalL1)
          ? ""
          : dirModalNameEn.trim() || translateStatusNameEn(dirModalL1, label);
        saveStatusMeta(l2DirKey(dirModalL1, key), {
          nameEn: resolvedNameEn,
          remark: dirModalRemark.trim(),
          ...temperatureMetaPatch(),
          isNew: true,
        });
        handleL1Click(dirModalL1);
        message.success("明细项已添加");
      } else if (dirModalL2) {
        const key = makeCustomL3Key(label);
        const bucket = l3BucketKey(dirModalL1, dirModalL2);
        const next = { ...customL3, [bucket]: [...(customL3[bucket] ?? []), { key, label, code }] };
        setCustomL3(next);
        persistCustomL3(next);
        const codeMap = { ...categoryCodes, [l3DirKey(dirModalL1, dirModalL2, key)]: code };
        setCategoryCodes(codeMap);
        persistCodeMap(STATUS_CATEGORY_CODES_KEY, codeMap);
        setSelectedL1(dirModalL1);
        setSelectedL2(dirModalL2);
        setExpandedL1(dirModalL1);
        setExpandedL2(l2ExpandKey(dirModalL1, dirModalL2));
        setSelectedL3Key(`${dirModalL1}|${dirModalL2}|${key}`);
        setDirFocus("l3");
        saveStatusMeta(l3DirKey(dirModalL1, dirModalL2, key), {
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
      saveStatusMeta(l3DirKey(dirModalL1, dirModalL2, dirModalL3), {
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
      saveStatusMeta(l2DirKey(dirModalL1, dirModalL2), {
        nameEn: dirModalNameEn.trim(),
        remark: dirModalRemark.trim(),
        ...temperatureMetaPatch(),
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
      saveStatusMeta(dirModalL1, { nameEn: dirModalNameEn.trim(), remark: dirModalRemark.trim() });
      message.success("一级分类名称已更新");
    }
    onCatalogChange?.();
    setDirModalOpen(false);
  }

  async function tryDeleteDirectory() {
    if (!selectedL1) return;
    if (dirFocus === "l3" && selectedL3Key && selectedL2) {
      const node = findStatusTreeNode(statusTree, selectedL3Key);
      if (!node) return;
      const statusCode = node.statusCode ?? "";
      const n = statusCode ? countSkusForL3(selectedL1, selectedL2, statusCode) : 0;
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
      } else if (statusCode) {
        const skuKey = `sku:${statusCode}`;
        const next = new Set(hiddenL3);
        next.add(l3DirKey(selectedL1, selectedL2, skuKey));
        setHiddenL3(next);
        persistHiddenL3(next);
      }
      setSelectedL3Key(null);
      setExpandedL2(null);
      setDirFocus("sub");
      onCatalogChange?.();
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
      onCatalogChange?.();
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
    persistCodeMap(STATUS_CATEGORY_CODES_KEY, codeMap);
    const meta = loadStatusCategoryMeta();
    for (const k of Object.keys(meta)) {
      if (k === selectedL1 || k.startsWith(`${selectedL1}:`)) delete meta[k];
    }
    persistStatusCategoryMeta(meta);
    onCatalogChange?.();
    clearSelection();
    message.success("一级分类已删除");
  }

  function renderDirListToolbar() {
    const hasSelection = selectedL1 !== null;
    const isSub = dirFocus === "sub" && !!selectedL2;
    const isL3 = dirFocus === "l3" && !!selectedL3Key;
    const addTitle = !selectedL1 ? "新建一级分类" : "新建明细项";
    const deleteTitle = selectedL1
      ? "确认删除该一级分类？需先清空其下所有明细数据"
      : "请先选择一级分类";
    const editTitle = selectedL1 ? "编辑一级分类" : "编辑";
    return (
      <Space size={2} onClick={(e) => e.stopPropagation()}>
        <Button type="text" size="small" icon={<PlusOutlined />} title={addTitle} onClick={openAddDirectory} />
        <Button
          type="text"
          size="small"
          icon={<EditOutlined />}
          title={editTitle}
          disabled={!hasSelection || (isL3 && !findStatusTreeNode(statusTree, selectedL3Key!)?.l3Key)}
          onClick={openEditDirectory}
        />
        <Popconfirm title={deleteTitle} disabled={!hasSelection} onConfirm={tryDeleteDirectory}>
          <Button type="text" size="small" icon={<MinusOutlined />} title="删除目录" danger disabled={!hasSelection} />
        </Popconfirm>
      </Space>
    );
  }

  function renderL3Node(node: StatusTreeNode) {
    const isSelected = selectedL3Key === node.key;
    return (
      <div
        key={node.key}
        className={`unit-tree-sub${isSelected ? " active" : ""}`}
        style={{ paddingLeft: 48 }}
        onClick={() => handleL3Click(node)}
      >
        {treeNodeLabel(node.label, node.count)}
      </div>
    );
  }

  function renderL2Node(l1Key: string, node: StatusTreeNode) {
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
            {treeNodeLabel(node.label, node.count)}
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

  function renderL1Node(node: StatusTreeNode) {
    const isSelected = selectedL1 === node.l1Key && !selectedL2 && !selectedL3Key && dirFocus === "category";
    const itemCount = subsForL1(node.l1Key).length;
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
          <span className="unit-tree-category-label">{treeNodeLabel(node.label, itemCount)}</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <Card
        className="panel-fill-card category-dual-pane-card"
        title="状态分类"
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
            <div className="unit-tree">{statusTree.map((n) => renderL1Node(n))}</div>
          </div>
        </div>
      </Card>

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
          {dirModalMode === "add" && !selectedL1 && (
            <Form.Item label="分类级别" required>
              <Radio.Group value={dirModalAddLevel} onChange={(e) => onAddLevelChange(e.target.value)}>
                <Radio value="top">一级分类</Radio>
                <Radio value="sub">二级分类</Radio>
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
          <Form.Item label="状态编码" required>
            <Input value={dirModalCode} readOnly placeholder="保存后不可修改" />
          </Form.Item>
          {isTemperatureCategory(dirModalL1 || selectedL1 || "") && (
            <>
              <Form.Item label="温藏类型" required>
                <Select
                  value={dirModalStorageType || undefined}
                  placeholder="选择温藏类型"
                  options={STORAGE_TYPE_OPTIONS.map((v) => ({ value: v, label: v }))}
                  onChange={(v) => {
                    setDirModalStorageType(v);
                    if (!dirModalLabel.trim()) {
                      setDirModalLabel(
                        buildTemperatureDisplayName(v, dirModalTempMin, dirModalTempMax),
                      );
                    }
                  }}
                />
              </Form.Item>
              <Space style={{ display: "flex", width: "100%" }} align="start">
                <Form.Item label="最低温度(℃)" style={{ flex: 1 }}>
                  <InputNumber
                    style={{ width: "100%" }}
                    value={dirModalTempMin}
                    onChange={(v) => {
                      const min = v ?? undefined;
                      setDirModalTempMin(min);
                      if (dirModalStorageType) {
                        setDirModalLabel(
                          buildTemperatureDisplayName(dirModalStorageType, min, dirModalTempMax),
                        );
                      }
                    }}
                  />
                </Form.Item>
                <Form.Item label="最高温度(℃)" style={{ flex: 1 }}>
                  <InputNumber
                    style={{ width: "100%" }}
                    value={dirModalTempMax}
                    onChange={(v) => {
                      const max = v ?? undefined;
                      setDirModalTempMax(max);
                      if (dirModalStorageType) {
                        setDirModalLabel(
                          buildTemperatureDisplayName(dirModalStorageType, dirModalTempMin, max),
                        );
                      }
                    }}
                  />
                </Form.Item>
              </Space>
            </>
          )}
          <Form.Item label="中文品名" required>
            <Input
              value={dirModalLabel}
              onChange={(e) => setDirModalLabel(e.target.value)}
              placeholder={
                dirModalMode === "add"
                  ? dirModalAddLevel === "top"
                    ? "如：计数类"
                    : dirModalAddLevel === "sub"
                      ? "如：良好"
                      : "如：待处理"
                  : ""
              }
              onPressEnter={saveDirectoryModal}
            />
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
            <div className="unit-dir-modal-hint">将与「货物状态」等同级显示在状态列表中</div>
          )}
        </Form>
      </Modal>
    </>
  );
}

const StatusCategoryPanel = forwardRef(StatusCategoryPanelInner);
export default StatusCategoryPanel;
