import { useCallback, useEffect, useMemo, useState, type Key, type MouseEvent } from "react";
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  Modal,
  Popconfirm,
  Radio,
  Row,
  Select,
  Space,
  Table,
  Typography,
  Upload,
  message,
} from "antd";
import {
  CloseOutlined,
  DownOutlined,
  EditOutlined,
  MinusOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  UpOutlined,
} from "@ant-design/icons";
import type { UploadProps } from "antd";
import CollapsibleTitleBar from "../../components/CollapsibleTitleBar";
import FlexTableHost from "../../components/FlexTableHost";
import ResizableSplit from "../../components/ResizableSplit";
import {
  ExportButton,
  ImportButton,
  QueryButton,
  ResetButton,
  TemplateButton,
} from "../../components/ActionIconButtons";
import { macaronColors } from "../../theme";
import { masterApi, type UnitDefinition, type UnitDefinitionQuery } from "./api";
import {
  DEMO_USER,
  UNIT_CATEGORIES,
  UNIT_SUB_CATEGORIES,
  categoryKeyFromLabel,
  subCategoryKeyFromLabel,
  type UnitCategoryKey,
  type UnitSubCategory,
  subCategoryLabel,
} from "./unit-config-constants";
import { UNIT_DEFINITION_CODE_PREFIX, nextMasterCode } from "./master-code";
import { masterStorageGetItem, masterStorageSetItem } from "./master-config-storage";
import { downloadUnitImportTemplateExcel, parseUnitImportRows } from "./unit-import-export";

interface CatalogCategory {
  key: string;
  label: string;
}

function isBuiltinCategory(key: string) {
  return UNIT_CATEGORIES.some((c) => c.key === key);
}

function isBuiltinSub(category: string, subKey: string) {
  const subs = UNIT_SUB_CATEGORIES[category as UnitCategoryKey];
  return subs?.some((s) => s.key === subKey) ?? false;
}

function makeCustomSubKey(label: string) {
  return `CUSTOM_${label.replace(/\s+/g, "_").slice(0, 24)}_${Date.now()}`;
}

function makeCustomCategoryKey(label: string) {
  return `CAT_${label.replace(/\s+/g, "_").slice(0, 20)}_${Date.now()}`;
}

const HIDDEN_SUBS_STORAGE_KEY = "unit-config-hidden-subs";
const HIDDEN_CATS_STORAGE_KEY = "unit-config-hidden-categories";
const CUSTOM_CATS_STORAGE_KEY = "unit-config-custom-categories";
const CUSTOM_SUBS_STORAGE_KEY = "unit-config-custom-subs";

function subDirKey(category: string, subKey: string) {
  return `${category}:${subKey}`;
}

function loadHiddenSubs(): Set<string> {
  try {
    const raw = masterStorageGetItem(HIDDEN_SUBS_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as string[];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function loadHiddenCats(): Set<string> {
  try {
    const raw = masterStorageGetItem(HIDDEN_CATS_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as string[];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function loadCustomCategories(): CatalogCategory[] {
  try {
    const raw = masterStorageGetItem(CUSTOM_CATS_STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as CatalogCategory[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function loadCustomSubs(): Partial<Record<string, UnitSubCategory[]>> {
  try {
    const raw = masterStorageGetItem(CUSTOM_SUBS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<Record<string, UnitSubCategory[]>>;
  } catch {
    return {};
  }
}

function persistHiddenSubs(keys: Set<string>) {
  masterStorageSetItem(HIDDEN_SUBS_STORAGE_KEY, JSON.stringify([...keys]));
}

function persistHiddenCats(keys: Set<string>) {
  masterStorageSetItem(HIDDEN_CATS_STORAGE_KEY, JSON.stringify([...keys]));
}

function persistCustomCategories(cats: CatalogCategory[]) {
  masterStorageSetItem(CUSTOM_CATS_STORAGE_KEY, JSON.stringify(cats));
}

function persistCustomSubs(subs: Partial<Record<string, UnitSubCategory[]>>) {
  masterStorageSetItem(CUSTOM_SUBS_STORAGE_KEY, JSON.stringify(subs));
}

const EMPTY_QUERY: UnitDefinitionQuery = {};

const UNIT_TABLE_COLUMNS_DATA = [
  { title: "单位编码", dataIndex: "unitCode", width: 100, ellipsis: true },
  { title: "中文名称", dataIndex: "nameCn", width: 120, ellipsis: true },
  { title: "英文名称", dataIndex: "nameEn", width: 120, ellipsis: true },
  { title: "单位", dataIndex: "unitSymbol", width: 72, ellipsis: true },
  { title: "备注", dataIndex: "remark", width: 100, ellipsis: true },
];

const UNIT_TABLE_COLUMNS_AUDIT = [
  { title: "创建人", dataIndex: "createdBy", width: 90, ellipsis: true },
  { title: "创建人ID", dataIndex: "createdById", width: 100, ellipsis: true },
  {
    title: "创建时间",
    dataIndex: "createdAt",
    width: 160,
    render: (v: string) => (v ? new Date(v).toLocaleString() : ""),
  },
  { title: "修改人", dataIndex: "updatedBy", width: 90, ellipsis: true },
  { title: "修改人ID", dataIndex: "updatedById", width: 100, ellipsis: true },
  {
    title: "修改时间",
    dataIndex: "updatedAt",
    width: 160,
    render: (v: string) => (v ? new Date(v).toLocaleString() : ""),
  },
];

const UNIT_TABLE_COLUMNS = [...UNIT_TABLE_COLUMNS_DATA, ...UNIT_TABLE_COLUMNS_AUDIT];

function csvCell(v: unknown) {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

function unitToForm(u: UnitDefinition) {
  return {
    unitCode: u.unitCode,
    nameCn: u.nameCn,
    nameEn: u.nameEn,
    unitSymbol: u.unitSymbol,
    remark: u.remark,
    subCategory: u.subCategory,
    createdBy: u.createdBy,
    createdById: u.createdById,
    createdAt: u.createdAt ? new Date(u.createdAt).toLocaleString() : "",
    updatedBy: u.updatedBy,
    updatedById: u.updatedById,
    updatedAt: u.updatedAt ? new Date(u.updatedAt).toLocaleString() : "",
  };
}

export default function UnitConfigPage() {
  const [units, setUnits] = useState<UnitDefinition[]>([]);
  const [allUnitCodes, setAllUnitCodes] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>("MEASURE");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<UnitDefinition | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [queryExpanded, setQueryExpanded] = useState(true);
  const [expandedCategory, setExpandedCategory] = useState<string | null>("MEASURE");
  const [query, setQuery] = useState<UnitDefinitionQuery>({ ...EMPTY_QUERY });
  const [queryForm] = Form.useForm();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [selectedSubCategory, setSelectedSubCategory] = useState<string | null>(null);
  const [subCategoryLocked, setSubCategoryLocked] = useState<string | undefined>();
  const [customCategories, setCustomCategories] = useState<CatalogCategory[]>(loadCustomCategories);
  const [customSubs, setCustomSubs] = useState<Partial<Record<string, UnitSubCategory[]>>>(loadCustomSubs);
  const [hiddenSubs, setHiddenSubs] = useState<Set<string>>(loadHiddenSubs);
  const [hiddenCategories, setHiddenCategories] = useState<Set<string>>(loadHiddenCats);
  const [categoryLabelOverrides, setCategoryLabelOverrides] = useState<Partial<Record<string, string>>>({});
  const [subLabelOverrides, setSubLabelOverrides] = useState<Record<string, string>>({});
  const [dirModalOpen, setDirModalOpen] = useState(false);
  const [dirModalMode, setDirModalMode] = useState<"add" | "edit">("add");
  const [dirModalAddLevel, setDirModalAddLevel] = useState<"top" | "sub">("sub");
  const [dirModalCategory, setDirModalCategory] = useState<string>("MEASURE");
  const [dirModalSubKey, setDirModalSubKey] = useState<string | undefined>();
  const [dirModalLabel, setDirModalLabel] = useState("");
  const [dirFocus, setDirFocus] = useState<"category" | "sub">("category");

  const allCategories = useMemo(
    () => [
      ...UNIT_CATEGORIES.filter((c) => !hiddenCategories.has(c.key)),
      ...customCategories.filter((c) => !hiddenCategories.has(c.key)),
    ],
    [customCategories, hiddenCategories],
  );

  const subsForCategory = useCallback(
    (cat: string) => {
      const builtin = UNIT_SUB_CATEGORIES[cat as UnitCategoryKey] ?? [];
      return [
        ...builtin.filter((s) => !hiddenSubs.has(subDirKey(cat, s.key))),
        ...(customSubs[cat] ?? []),
      ];
    },
    [customSubs, hiddenSubs],
  );

  const getCategoryLabel = useCallback(
    (cat: string) => {
      const override = categoryLabelOverrides[cat];
      if (override) return override;
      const custom = customCategories.find((c) => c.key === cat);
      const builtin = UNIT_CATEGORIES.find((c) => c.key === cat);
      return custom?.label ?? builtin?.label ?? cat;
    },
    [categoryLabelOverrides, customCategories],
  );

  const getSubLabel = useCallback(
    (cat: string, subKey: string) => {
      const override = subLabelOverrides[subDirKey(cat, subKey)];
      if (override) return override;
      const builtin = UNIT_SUB_CATEGORIES[cat as UnitCategoryKey]?.find((s) => s.key === subKey);
      const custom = (customSubs[cat] ?? []).find((s) => s.key === subKey);
      return custom?.label ?? builtin?.label ?? subKey;
    },
    [subLabelOverrides, customSubs],
  );

  const refreshAllUnitCodes = useCallback(async () => {
    try {
      const res = await masterApi.listUnitDefinitions();
      setAllUnitCodes(res.data.map((u) => u.unitCode));
    } catch {
      setAllUnitCodes([]);
    }
  }, []);

  const load = useCallback(async (category: string, q: UnitDefinitionQuery = query) => {
    setLoading(true);
    try {
      const res = await masterApi.listUnitDefinitions({ ...q, category });
      setUnits(res.data);
      await refreshAllUnitCodes();
      if (!res.data.length) {
        message.info("当前大类下暂无单位，可点「模板」导入或「新建」添加");
      }
    } catch (e) {
      message.error(`加载单位失败：${e}。请确认后端已在 3000 端口启动`);
      setUnits([]);
    } finally {
      setLoading(false);
    }
  }, [query, refreshAllUnitCodes]);

  useEffect(() => {
    refreshAllUnitCodes();
  }, [refreshAllUnitCodes]);

  useEffect(() => {
    if (!selectedCategory) {
      setUnits([]);
      return;
    }
    load(selectedCategory);
  }, [selectedCategory]);

  useEffect(() => {
    if (detailOpen && subCategoryLocked) {
      form.setFieldValue("subCategory", subCategoryLocked);
    }
  }, [detailOpen, subCategoryLocked, form]);

  const filteredUnits = useMemo(() => units, [units]);

  const unitsBySub = useMemo(() => {
    const map = new Map<string, UnitDefinition[]>();
    if (!selectedCategory) return map;
    for (const sub of subsForCategory(selectedCategory)) {
      map.set(sub.key, []);
    }
    for (const u of filteredUnits) {
      const list = map.get(u.subCategory) ?? [];
      list.push(u);
      map.set(u.subCategory, list);
    }
    return map;
  }, [filteredUnits, selectedCategory, subsForCategory]);

  async function countUnitsInSub(category: string, subKey: string) {
    if (category === selectedCategory) {
      return unitsBySub.get(subKey)?.length ?? 0;
    }
    const res = await masterApi.listUnitDefinitions({ category, subCategory: subKey });
    return res.data.length;
  }

  async function countUnitsInCategory(category: string) {
    if (category === selectedCategory) {
      return filteredUnits.length;
    }
    const res = await masterApi.listUnitDefinitions({ category });
    return res.data.length;
  }

  function openAddDirectory() {
    setDirModalMode("add");
    setDirModalSubKey(undefined);
    setDirModalLabel("");
    if (!selectedCategory) {
      setDirModalAddLevel("top");
    } else {
      setDirModalAddLevel("sub");
      setDirModalCategory(selectedCategory);
    }
    setDirModalOpen(true);
  }

  function openEditDirectory(category: string, subKey?: string) {
    setDirModalMode("edit");
    setDirModalCategory(category);
    setDirModalSubKey(subKey);
    setDirModalLabel(subKey ? getSubLabel(category, subKey) : getCategoryLabel(category));
    setDirModalOpen(true);
  }

  function saveDirectoryModal() {
    const label = dirModalLabel.trim();
    if (!label) {
      message.warning("请输入目录名称");
      return;
    }
    if (dirModalMode === "add") {
      if (dirModalAddLevel === "top") {
        const key = makeCustomCategoryKey(label);
        const nextCats = [...customCategories, { key, label }];
        setCustomCategories(nextCats);
        persistCustomCategories(nextCats);
        const nextSubs = { ...customSubs, [key]: [] };
        setCustomSubs(nextSubs);
        persistCustomSubs(nextSubs);
        setExpandedCategory(key);
        handleCategoryClick(key);
        message.success("一级目录已添加");
      } else {
        const key = makeCustomSubKey(label);
        const nextSubs = {
          ...customSubs,
          [dirModalCategory]: [...(customSubs[dirModalCategory] ?? []), { key, label }],
        };
        setCustomSubs(nextSubs);
        persistCustomSubs(nextSubs);
        setExpandedCategory(dirModalCategory);
        handleSubClick(dirModalCategory, key);
        message.success("维护类型已添加");
      }
    } else if (dirModalSubKey) {
      const customList = customSubs[dirModalCategory] ?? [];
      const isCustom = customList.some((s) => s.key === dirModalSubKey);
      if (isCustom) {
        const nextSubs = {
          ...customSubs,
          [dirModalCategory]: (customSubs[dirModalCategory] ?? []).map((s) =>
            s.key === dirModalSubKey ? { ...s, label } : s,
          ),
        };
        setCustomSubs(nextSubs);
        persistCustomSubs(nextSubs);
      } else {
        setSubLabelOverrides((prev) => ({ ...prev, [subDirKey(dirModalCategory, dirModalSubKey)]: label }));
      }
      message.success("维护类型名称已更新");
    } else {
      const isCustomCat = customCategories.some((c) => c.key === dirModalCategory);
      if (isCustomCat) {
        const nextCats = customCategories.map((c) =>
          c.key === dirModalCategory ? { ...c, label } : c,
        );
        setCustomCategories(nextCats);
        persistCustomCategories(nextCats);
      } else {
        setCategoryLabelOverrides((prev) => ({ ...prev, [dirModalCategory]: label }));
      }
      message.success("大类名称已更新");
    }
    setDirModalOpen(false);
  }

  async function tryDeleteSub(category: string, subKey: string) {
    const count = await countUnitsInSub(category, subKey);
    if (count > 0) {
      message.warning("请先清空该维护类型下的所有单位数据，再删除此目录");
      return;
    }
    const nextHidden = new Set(hiddenSubs);
    let nextCustom = customSubs[category] ?? [];
    if (isBuiltinSub(category, subKey)) {
      nextHidden.add(subDirKey(category, subKey));
      setHiddenSubs(nextHidden);
      persistHiddenSubs(nextHidden);
    } else {
      nextCustom = nextCustom.filter((s) => s.key !== subKey);
      const nextSubs = { ...customSubs, [category]: nextCustom };
      setCustomSubs(nextSubs);
      persistCustomSubs(nextSubs);
    }
    if (selectedSubCategory === subKey && category === selectedCategory) {
      const rest = [
        ...((UNIT_SUB_CATEGORIES[category as UnitCategoryKey] ?? []).filter(
          (s) => s.key !== subKey && !nextHidden.has(subDirKey(category, s.key)),
        )),
        ...nextCustom,
      ];
      if (rest[0]) handleSubClick(category, rest[0].key);
      else {
        setSelectedSubCategory(null);
        setDirFocus("category");
      }
    }
    message.success("维护类型目录已删除");
  }

  async function tryDeleteCategory(category: string) {
    const total = await countUnitsInCategory(category);
    if (total > 0) {
      message.warning("请先清空该大类下所有维护类型中的单位数据，再删除此目录");
      return;
    }
    for (const sub of subsForCategory(category)) {
      const n = await countUnitsInSub(category, sub.key);
      if (n > 0) {
        message.warning(`请先清空「${getSubLabel(category, sub.key)}」下的单位数据`);
        return;
      }
    }
    if (isBuiltinCategory(category)) {
      const nextHidden = new Set(hiddenCategories);
      nextHidden.add(category);
      setHiddenCategories(nextHidden);
      persistHiddenCats(nextHidden);
    } else {
      const nextCats = customCategories.filter((c) => c.key !== category);
      setCustomCategories(nextCats);
      persistCustomCategories(nextCats);
      const nextSubs = { ...customSubs };
      delete nextSubs[category];
      setCustomSubs(nextSubs);
      persistCustomSubs(nextSubs);
    }
    if (selectedCategory === category) {
      clearSelection();
    }
    message.success("一级目录已删除");
  }

  function runQuery() {
    if (!selectedCategory) return;
    const v = queryForm.getFieldsValue();
    const next = { ...EMPTY_QUERY, ...v };
    setQuery(next);
    load(selectedCategory, next);
  }

  function resetQuery() {
    queryForm.resetFields();
    setQuery({ ...EMPTY_QUERY });
    if (selectedCategory) load(selectedCategory, { ...EMPTY_QUERY });
  }

  function clearSelection() {
    setSelectedCategory(null);
    setSelectedSubCategory(null);
    setExpandedCategory(null);
    setDirFocus("category");
    setSelectedId(null);
    setEditing(null);
    setDetailOpen(false);
    setSubCategoryLocked(undefined);
    form.resetFields();
  }

  function handleCategoryClick(key: string) {
    if (selectedCategory === key && selectedSubCategory === null && dirFocus === "category") {
      clearSelection();
      return;
    }
    setSelectedCategory(key);
    setExpandedCategory(key);
    setSelectedSubCategory(null);
    setDirFocus("category");
    setSelectedId(null);
    setEditing(null);
    setDetailOpen(false);
    setSubCategoryLocked(undefined);
    form.resetFields();
  }

  function handleSubClick(categoryKey: string, subKey: string) {
    if (selectedCategory === categoryKey && selectedSubCategory === subKey && dirFocus === "sub") {
      setSelectedSubCategory(null);
      setDirFocus("category");
      setSelectedId(null);
      if (detailOpen) {
        setDetailOpen(false);
        setEditing(null);
        setSubCategoryLocked(undefined);
        form.resetFields();
      }
      return;
    }
    if (categoryKey !== selectedCategory) {
      setSelectedCategory(categoryKey);
      setExpandedCategory(categoryKey);
    }
    setSelectedSubCategory(subKey);
    setDirFocus("sub");
    setSelectedId(null);
    if (detailOpen) {
      setDetailOpen(false);
      setEditing(null);
      setSubCategoryLocked(undefined);
      form.resetFields();
    }
  }

  function toggleCategoryExpand(key: string, e: MouseEvent) {
    e.stopPropagation();
    if (expandedCategory === key) {
      setExpandedCategory(null);
    } else {
      setExpandedCategory(key);
      if (selectedCategory !== key) handleCategoryClick(key);
    }
  }

  function startCreate(subCategory?: string | null, lockSubCategory = false) {
    if (!selectedCategory) {
      message.warning("请先选择大类和维护类型");
      return;
    }
    setEditing(null);
    setSelectedId(null);
    setDetailOpen(true);
    const sub = subCategory ?? selectedSubCategory ?? subsForCategory(selectedCategory)[0]?.key;
    if (sub) setSelectedSubCategory(sub);
    setSubCategoryLocked(lockSubCategory && subCategory ? subCategory : undefined);
    form.resetFields();
    const nextCode = nextMasterCode(UNIT_DEFINITION_CODE_PREFIX, allUnitCodes);
    queueMicrotask(() => {
      form.setFieldsValue({
        subCategory: sub,
        unitCode: nextCode,
        nameCn: "",
        nameEn: "",
        unitSymbol: "",
        remark: "",
        createdBy: DEMO_USER.name,
        createdById: DEMO_USER.id,
        createdAt: "",
        updatedBy: "",
        updatedById: "",
        updatedAt: "",
      });
    });
  }

  function startEdit(u: UnitDefinition) {
    setEditing(u);
    setSelectedId(u.id);
    setDetailOpen(true);
    setSelectedSubCategory(u.subCategory);
    setSubCategoryLocked(undefined);
    form.setFieldsValue(unitToForm(u));
  }

  function closeDetail() {
    setDetailOpen(false);
    setEditing(null);
    setSelectedId(null);
    setSubCategoryLocked(undefined);
    form.resetFields();
  }

  function getSelectedUnit() {
    return units.find((x) => x.id === selectedId);
  }

  function canActInSub(subKey: string) {
    const u = getSelectedUnit();
    return !!u && u.subCategory === subKey;
  }

  function detailTitleSubLabel() {
    if (!selectedCategory) return "";
    const subKey =
      subCategoryLocked ??
      selectedSubCategory ??
      editing?.subCategory ??
      form.getFieldValue("subCategory");
    return getSubLabel(selectedCategory, subKey ?? "");
  }

  const currentSub =
    selectedCategory && selectedSubCategory
      ? subsForCategory(selectedCategory).find((s) => s.key === selectedSubCategory)
      : undefined;
  const tableColumns = useMemo(() => {
    if (!selectedCategory) return UNIT_TABLE_COLUMNS;
    const maintTypeColumn = {
      title: "维护类型",
      dataIndex: "subCategory",
      width: 110,
      ellipsis: true,
      render: (sub: string) => getSubLabel(selectedCategory, sub),
    };
    return [
      UNIT_TABLE_COLUMNS_DATA[0],
      UNIT_TABLE_COLUMNS_DATA[1],
      UNIT_TABLE_COLUMNS_DATA[2],
      UNIT_TABLE_COLUMNS_DATA[3],
      maintTypeColumn,
      UNIT_TABLE_COLUMNS_DATA[4],
      ...UNIT_TABLE_COLUMNS_AUDIT,
    ];
  }, [selectedCategory, getSubLabel]);

  const displayUnits = useMemo(() => {
    if (!selectedCategory) return [];
    if (selectedSubCategory) {
      return units.filter((u) => u.subCategory === selectedSubCategory);
    }
    return units;
  }, [units, selectedCategory, selectedSubCategory]);

  const currentSubUnits = displayUnits;

  function renderDirListToolbar() {
    const hasSelection = selectedCategory !== null;
    const isSub = dirFocus === "sub" && !!selectedSubCategory;
    const addTitle = !selectedCategory ? "新建一级目录" : "新建维护类型";
    const deleteTitle = isSub
      ? "确认删除该维护类型？需先清空其下所有单位数据"
      : "确认删除该大类？需先清空其下所有维护类型中的单位数据";
    return (
      <Space size={2} onClick={(e) => e.stopPropagation()}>
        <Button type="text" size="small" icon={<PlusOutlined />} title={addTitle} onClick={openAddDirectory} />
        <Button
          type="text"
          size="small"
          icon={<EditOutlined />}
          title={isSub ? "编辑维护类型" : "编辑大类"}
          disabled={!hasSelection}
          onClick={() => {
            if (!selectedCategory) return;
            if (isSub && selectedSubCategory) {
              openEditDirectory(selectedCategory, selectedSubCategory);
            } else {
              openEditDirectory(selectedCategory);
            }
          }}
        />
        <Popconfirm
          title={deleteTitle}
          disabled={!hasSelection}
          onConfirm={() => {
            if (!selectedCategory) return;
            if (isSub && selectedSubCategory) {
              tryDeleteSub(selectedCategory, selectedSubCategory);
            } else {
              tryDeleteCategory(selectedCategory);
            }
          }}
        >
          <Button type="text" size="small" icon={<MinusOutlined />} title="删除目录" danger disabled={!hasSelection} />
        </Popconfirm>
      </Space>
    );
  }

  function renderUnitTree() {
    return (
      <div className="unit-tree">
        {allCategories.map((cat) => {
          const isSelected = selectedCategory === cat.key;
          const isExpanded = expandedCategory === cat.key;
          return (
            <div key={cat.key} className="unit-tree-group">
              <div
                className={`unit-tree-category${isSelected ? " active" : ""}`}
                onClick={() => handleCategoryClick(cat.key)}
              >
                <Radio
                  checked={isSelected}
                  className="unit-tree-category-radio"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCategoryClick(cat.key);
                  }}
                />
                <span className="unit-tree-category-label">{getCategoryLabel(cat.key)}</span>
                <Button
                  type="text"
                  size="small"
                  className="unit-tree-toggle"
                  icon={isExpanded ? <UpOutlined /> : <DownOutlined />}
                  title={isExpanded ? "收起" : "展开"}
                  onClick={(e) => toggleCategoryExpand(cat.key, e)}
                />
              </div>
              {isExpanded && (
                <div className="unit-tree-subs">
                  {subsForCategory(cat.key).map((sub) => {
                    const count = isSelected ? (unitsBySub.get(sub.key)?.length ?? 0) : null;
                    const subActive = isSelected && selectedSubCategory === sub.key && dirFocus === "sub";
                    return (
                      <div
                        key={sub.key}
                        className={`unit-tree-sub${subActive ? " active" : ""}`}
                        onClick={() => handleSubClick(cat.key, sub.key)}
                        title={getSubLabel(cat.key, sub.key)}
                      >
                        {getSubLabel(cat.key, sub.key)}
                        {count !== null ? `（${count}）` : ""}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  function unitRowSelection(subKey: string | null) {
    const rowActive =
      !!selectedId &&
      (!subKey || (selectedSubCategory === subKey && canActInSub(subKey)));
    return {
      type: "radio" as const,
      selectedRowKeys: rowActive ? [selectedId!] : [],
      onChange: (keys: Key[]) => {
        const id = (keys[0] as string) ?? null;
        setSelectedId(id);
        const u = units.find((x) => x.id === id);
        if (u) setSelectedSubCategory(u.subCategory);
      },
    };
  }

  function canActOnSelectedRow() {
    return !!getSelectedUnit();
  }

  function renderCrudIcons(opts: {
    onCreate: () => void;
    onEdit?: () => void;
    editDisabled?: boolean;
    deleteDisabled?: boolean;
    onDelete?: () => void;
  }) {
    return (
      <Space size={2} onClick={(e) => e.stopPropagation()}>
        <Button type="text" size="small" icon={<PlusOutlined />} title="新建" onClick={opts.onCreate} />
        <Button
          type="text"
          size="small"
          icon={<EditOutlined />}
          title="编辑"
          disabled={opts.editDisabled}
          onClick={opts.onEdit}
        />
        <Popconfirm title="确认删除所选单位？" onConfirm={opts.onDelete} disabled={opts.deleteDisabled}>
          <Button
            type="text"
            size="small"
            icon={<MinusOutlined />}
            title="删除"
            danger
            disabled={opts.deleteDisabled}
          />
        </Popconfirm>
      </Space>
    );
  }

  async function handleSave() {
    const fieldsToValidate = subCategoryLocked
      ? (["nameCn", "nameEn", "unitSymbol", "remark"] as const)
      : (["subCategory", "nameCn", "nameEn", "unitSymbol", "remark"] as const);
    let v: Record<string, string | undefined>;
    try {
      v = await form.validateFields([...fieldsToValidate]);
    } catch {
      return;
    }
    if (!selectedCategory) {
      message.error("请先选择大类");
      return;
    }
    const subCategory =
      subCategoryLocked ??
      v.subCategory ??
      selectedSubCategory ??
      subsForCategory(selectedCategory)[0]?.key;
    if (!subCategory) {
      message.error("请选择维护类型");
      return;
    }
    const body = {
      category: selectedCategory,
      subCategory,
      nameCn: v.nameCn,
      nameEn: v.nameEn,
      unitSymbol: v.unitSymbol,
      remark: v.remark,
    };
    try {
      if (editing) {
        await masterApi.updateUnitDefinition(editing.id, {
          ...body,
          updatedBy: DEMO_USER.name,
          updatedById: DEMO_USER.id,
        });
        message.success("单位已保存");
      } else {
        await masterApi.createUnitDefinition({
          ...body,
          unitCode:
            form.getFieldValue("unitCode") ||
            nextMasterCode(UNIT_DEFINITION_CODE_PREFIX, allUnitCodes),
          createdBy: DEMO_USER.name,
          createdById: DEMO_USER.id,
        });
        message.success("单位已创建");
      }
      if (selectedCategory) load(selectedCategory);
      closeDetail();
    } catch (e) {
      message.error(String(e));
    }
  }

  async function handleDelete(id?: string) {
    const target = id ?? selectedId;
    if (!target) {
      message.warning("请先选择一条单位");
      return;
    }
    try {
      await masterApi.deleteUnitDefinition(target);
      message.success("单位已删除");
      if (editing?.id === target || selectedId === target) closeDetail();
      if (selectedCategory) load(selectedCategory);
    } catch (e) {
      message.error(String(e));
    }
  }

  function downloadTemplate() {
    if (!selectedCategory) {
      message.warning("请先选择大类");
      return;
    }
    downloadUnitImportTemplateExcel(selectedCategory as UnitCategoryKey);
  }

  async function importUnitsFromFile(file: File) {
    const rows = await parseUnitImportRows(file);
    if (rows.length < 2) {
      message.error("文件无有效数据（至少需要表头与一行数据）");
      return;
    }
    let ok = 0;
    let skip = 0;
    let fail = 0;
    const errors: string[] = [];
    const importedCategories = new Set<string>();

    for (let i = 1; i < rows.length; i++) {
      const cols = rows[i];
      if (cols.length < 4) {
        skip++;
        continue;
      }
      const [catLabel, subLabel, unitCode, nameCn, nameEn, unitSymbol, remark] =
        cols.length >= 7
          ? cols
          : [cols[0], cols[1], cols[2], cols[3], cols[4], "", cols[5]];
      const code = unitCode?.trim();
      const cn = nameCn?.trim();
      if (!cn) {
        skip++;
        continue;
      }
      const category =
        categoryKeyFromLabel(catLabel ?? "") ??
        customCategories.find((c) => c.label === catLabel?.trim())?.key ??
        selectedCategory ??
        undefined;
      if (!category) {
        fail++;
        errors.push(`第 ${i + 1} 行：分类「${catLabel}」无法识别`);
        continue;
      }
      const subCategory =
        subCategoryKeyFromLabel(category as UnitCategoryKey, subLabel ?? "") ??
        subsForCategory(category).find((s) => s.label === subLabel?.trim())?.key;
      if (!subCategory) {
        fail++;
        errors.push(`第 ${i + 1} 行：维护类型「${subLabel}」无法识别`);
        continue;
      }
      try {
        await masterApi.createUnitDefinition({
          category,
          subCategory,
          ...(code ? { unitCode: code } : {}),
          nameCn: cn,
          nameEn: nameEn?.trim() || undefined,
          unitSymbol: unitSymbol?.trim() || undefined,
          remark: remark?.trim() || undefined,
          createdBy: DEMO_USER.name,
          createdById: DEMO_USER.id,
        });
        ok++;
        importedCategories.add(category);
      } catch (e) {
        const msg = String(e);
        if (msg.includes("已存在")) {
          skip++;
        } else {
          fail++;
          errors.push(`第 ${i + 1} 行：${msg}`);
        }
      }
    }

    if (selectedCategory && importedCategories.has(selectedCategory)) {
      if (selectedCategory) load(selectedCategory);
    }
    if (ok === 0 && fail === 0 && skip > 0) {
      message.warning(`导入未新增数据：${skip} 条被跳过（重复或字段不完整）`);
    } else if (fail > 0) {
      message.warning(`导入完成：成功 ${ok} 条，跳过 ${skip} 条，失败 ${fail} 条。${errors.slice(0, 3).join("；")}`);
    } else {
      message.success(`导入完成：成功 ${ok} 条${skip ? `，跳过 ${skip} 条（重复或无效）` : ""}`);
    }
  }

  function exportCsv() {
    if (!selectedCategory) {
      message.warning("请先选择大类");
      return;
    }
    const rows = filteredUnits.filter((u) => !selectedId || u.id === selectedId);
    if (!rows.length) {
      message.warning("无数据可导出");
      return;
    }
    const header = ["分类", "维护类型", "单位编码", "中文名称", "英文名称", "单位", "备注"];
    const catLabel = getCategoryLabel(selectedCategory);
    const lines = rows.map((u) => [
      catLabel,
      subCategoryLabel(selectedCategory as UnitCategoryKey, u.subCategory),
      u.unitCode,
      u.nameCn,
      u.nameEn ?? "",
      u.unitSymbol ?? "",
      u.remark ?? "",
    ].map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","));
    const blob = new Blob(["\uFEFF" + [header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `unit_export_${selectedCategory}_${Date.now()}.csv`;
    a.click();
  }

  const importProps: UploadProps = {
    accept: ".csv,.txt,.xlsx,.xls",
    showUploadList: false,
    beforeUpload: async (file) => {
      await importUnitsFromFile(file);
      return false;
    },
  };

  const detailForm = (
    <Form form={form} layout="vertical" requiredMark>
      {subCategoryLocked ? (
        <Form.Item name="subCategory" hidden>
          <Input />
        </Form.Item>
      ) : (
        <Form.Item name="subCategory" label="维护类型" rules={[{ required: true }]}>
          <Select
            disabled={!!editing}
            options={subsForCategory(selectedCategory!).map((s) => ({
              value: s.key,
              label: getSubLabel(selectedCategory!, s.key),
            }))}
          />
        </Form.Item>
      )}
      <Row gutter={16}>
        <Col span={12}>
          <Form.Item name="unitCode" label="单位编码">
            <Input readOnly placeholder="自动生成，不可修改" />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item name="nameCn" label="中文名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item name="nameEn" label="英文名称">
            <Input />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item name="unitSymbol" label="单位" rules={[{ required: true, message: "请输入单位符号" }]}>
            <Input placeholder="如 m、kg、L" />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item name="remark" label="备注">
            <Input />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item name="createdBy" label="创建人">
            <Input readOnly />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item name="createdById" label="创建人ID">
            <Input readOnly />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item name="createdAt" label="创建时间">
            <Input readOnly placeholder="保存后自动生成" />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item name="updatedBy" label="修改人">
            <Input readOnly placeholder="保存后自动更新" />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item name="updatedById" label="修改人ID">
            <Input readOnly placeholder="保存后自动更新" />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item name="updatedAt" label="修改时间">
            <Input readOnly placeholder="保存后自动更新" />
          </Form.Item>
        </Col>
      </Row>
    </Form>
  );

  return (
    <div className="sku-page">
      <div className="sku-query-toolbar">
        <div className="sku-query-toolbar-left">
          <CollapsibleTitleBar
            title="单位配置"
            expanded={queryExpanded}
            onToggle={() => setQueryExpanded(!queryExpanded)}
            toggleTitle={queryExpanded ? "收起查询条件" : "展开查询条件"}
          />
        </div>
        <Space wrap size={8}>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            单位库共 {allUnitCodes.length} 条
            {selectedCategory && units.length > 0
              ? ` · 当前大类 ${displayUnits.length} 条`
              : ""}
          </Typography.Text>
          <QueryButton title="查询" onClick={runQuery} />
          <ResetButton title="重置" onClick={resetQuery} />
          <TemplateButton title="模板" onClick={downloadTemplate} />
          <Upload {...importProps}><ImportButton title="导入" /></Upload>
          <ExportButton title="导出" onClick={exportCsv} />
        </Space>
      </div>

      {queryExpanded && (
        <div className="sku-query-fields-panel">
          <Form form={queryForm} className="sku-query-fields" layout="vertical">
            <Row gutter={12} className="query-fields-row">
              <Col><Form.Item name="unitCode" label="单位编码"><Input allowClear size="small" onPressEnter={runQuery} /></Form.Item></Col>
              <Col><Form.Item name="nameCn" label="中文名称"><Input allowClear size="small" onPressEnter={runQuery} /></Form.Item></Col>
              <Col><Form.Item name="nameEn" label="英文名称"><Input allowClear size="small" onPressEnter={runQuery} /></Form.Item></Col>
              <Col><Form.Item name="remark" label="备注"><Input allowClear size="small" onPressEnter={runQuery} /></Form.Item></Col>
            </Row>
          </Form>
        </div>
      )}

      <div className="sku-work-area">
        <ResizableSplit
          className="resizable-split-fill"
          defaultLeftPct={28}
          minLeftPx={220}
          minRightPx={400}
          left={
            <Card
              className="panel-fill-card category-dual-pane-card"
              title="单位列表"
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
                <div className="unit-category-list">{renderUnitTree()}</div>
              </div>
            </Card>
          }
          right={
            <div className="panel-fill-pane">
            {detailOpen ? (
              <Card className="panel-fill-card" size="small" styles={{ body: { padding: "8px 16px", display: "flex", flexDirection: "column", minHeight: 0 } }}>
                <div className="sku-detail-header">
                  <span className="sku-detail-title">
                    {editing ? `编辑单位 · ${editing.unitCode}` : "新建单位"}
                    {" · "}
                    {detailTitleSubLabel()}
                  </span>
                  <Space wrap size={8}>
                    <Button type="primary" size="small" icon={<SaveOutlined />} title="保存" onClick={handleSave} />
                    <Button
                      size="small"
                      icon={<ReloadOutlined />}
                      title="重置"
                      onClick={() => {
                        form.resetFields();
                        if (editing) {
                          form.setFieldsValue(unitToForm(editing));
                        } else {
                          startCreate(subCategoryLocked ?? selectedSubCategory ?? undefined, !!subCategoryLocked);
                        }
                      }}
                    />
                    <Button size="small" icon={<CloseOutlined />} title="关闭" onClick={closeDetail} />
                  </Space>
                </div>
                <div className="sku-detail-scroll sku-detail-form">
                  {detailForm}
                </div>
              </Card>
            ) : !selectedCategory ? (
              <Card
                className="panel-fill-card"
                size="small"
                title="维护主界面"
                styles={{ body: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" } }}
              >
                <div className="sku-empty-hint">
                  未选中任何目录。点击大类可取消勾选；全部取消后，点左侧「+」可新建与「计量单位」同级的一级目录。
                </div>
              </Card>
            ) : (
              <Card
                className="panel-fill-card"
                size="small"
                title={
                  selectedSubCategory
                    ? `${getCategoryLabel(selectedCategory)} · ${currentSub ? getSubLabel(selectedCategory, currentSub.key) : "维护类型"}`
                    : `${getCategoryLabel(selectedCategory)} · 全部维护类型（${displayUnits.length} 条）`
                }
                extra={renderCrudIcons({
                  onCreate: () => startCreate(selectedSubCategory ?? undefined, !!selectedSubCategory),
                  onEdit: () => {
                    const u = getSelectedUnit();
                    if (u) startEdit(u);
                  },
                  editDisabled: selectedSubCategory
                    ? !canActInSub(selectedSubCategory)
                    : !canActOnSelectedRow(),
                  deleteDisabled: selectedSubCategory
                    ? !canActInSub(selectedSubCategory)
                    : !canActOnSelectedRow(),
                  onDelete: () => handleDelete(selectedId ?? undefined),
                })}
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
                <FlexTableHost>
                  {(scrollY) => (
                    <Table
                      rowKey="id"
                      size="small"
                      loading={loading}
                      pagination={false}
                      scroll={{ x: "max-content", y: scrollY }}
                      dataSource={currentSubUnits}
                      rowSelection={unitRowSelection(selectedSubCategory)}
                      onRow={(r) => ({
                        onClick: () => {
                          setSelectedId(r.id);
                          setSelectedSubCategory(r.subCategory);
                        },
                        onDoubleClick: () => startEdit(r),
                        style: {
                          cursor: "pointer",
                          background: selectedId === r.id ? macaronColors.selectedRow : undefined,
                        },
                      })}
                      columns={tableColumns}
                    />
                  )}
                </FlexTableHost>
              </Card>
            )}
            </div>
          }
        />
      </div>

      <Modal
        title={
          dirModalMode === "add"
            ? dirModalAddLevel === "top"
              ? "新建一级目录"
              : "新建维护类型"
            : dirModalSubKey
              ? "编辑维护类型"
              : "编辑大类"
        }
        open={dirModalOpen}
        onOk={saveDirectoryModal}
        onCancel={() => setDirModalOpen(false)}
        destroyOnClose
        okText="确定"
        cancelText="取消"
      >
        <Form layout="vertical" style={{ marginTop: 8 }}>
          <Form.Item label="目录名称" required>
            <Input
              value={dirModalLabel}
              onChange={(e) => setDirModalLabel(e.target.value)}
              placeholder={
                dirModalMode === "add"
                  ? dirModalAddLevel === "top"
                    ? "如：计数单位"
                    : "如：重量单位"
                  : ""
              }
              onPressEnter={saveDirectoryModal}
            />
          </Form.Item>
          {dirModalMode === "add" && dirModalAddLevel === "sub" && (
            <div className="unit-dir-modal-hint">将添加到「{getCategoryLabel(dirModalCategory)}」下</div>
          )}
          {dirModalMode === "add" && dirModalAddLevel === "top" && (
            <div className="unit-dir-modal-hint">将与「计量单位」等同级显示在单位列表中</div>
          )}
        </Form>
      </Modal>
    </div>
  );
}
