import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Upload,
  message,
} from "antd";
import {
  CloseOutlined,
  EditOutlined,
  FullscreenOutlined,
  MinusOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  SendOutlined,
} from "@ant-design/icons";
import type { UploadProps } from "antd";
import AppCollapse from "../../components/AppCollapse";
import CollapsibleTitleBar from "../../components/CollapsibleTitleBar";
import FlexTableHost from "../../components/FlexTableHost";
import ResizableSplit from "../../components/ResizableSplit";
import {
  ExportButton,
  ImportButton,
  QueryButton,
  ResetButton,
} from "../../components/ActionIconButtons";
import { useTableRowSelection } from "../../hooks/useTableRowSelection";
import { useUiTheme } from "../../UiThemeProvider";
import {
  masterApi,
  type MsdsParseResult,
  type Owner,
  type Sku,
  type SkuQueryParams,
} from "./api";
import MsdsPanel from "./MsdsPanel";
import SkuFullscreenView from "./SkuFullscreenView";
import SkuImageUpload from "./SkuImageUpload";
import {
  BillingSection,
  CategoryTripleFieldSection,
  InventoryControlSection,
  OpsControlSection,
  PackagingSpecsFormSection,
  QcSchemeSection,
} from "./SkuExtendedSections";
import {
  DG_FIELD_KEYS,
  FIRE_RISKS,
  GHS_HAZARD_CATEGORIES,
  GHS_PICTOGRAMS,
  PACKAGING_GROUPS,
  PHYSICAL_FORMS,
  SIGNAL_WORDS,
  SKU_STATUS_LABELS,
  STORAGE_ZONES,
} from "./sku-ghs-options";
import { skuListColumns } from "./sku-list-columns";
import { opts, useSkuMasterOptions } from "./sku-master-config";
import { normalizeGoodsStatusCode } from "./status-code-resolver";
import { SkuRequiredItem } from "./sku-form-utils";
import { useProductCategoryOptions } from "./product-category-options";
import { firstUnitValue, flattenUnitOptions, resolveUnitValue, unitSelectOptions, useUnitConfigOptions } from "./useUnitConfigOptions";

const EMPTY_QUERY: SkuQueryParams = {};

function skuToForm(sku: Sku): Record<string, unknown> {
  const ext = sku.extendedAttributes ?? {};
  const qc = ext.qcScheme;
  const dg = sku.dgAttributes ?? {};
  const form: Record<string, unknown> = {
    ownerId: sku.ownerId,
    materialNo: sku.materialNo,
    companyMaterialNo: sku.companyMaterialNo,
    mnemonicCode: sku.mnemonicCode,
    cargoCategory: sku.cargoCategory,
    barcode: sku.barcode,
    nameCn: sku.nameCn,
    nameEn: sku.nameEn,
    subtitle: sku.subtitle,
    spec: sku.spec,
    brand: sku.brand,
    goodsStatus: normalizeGoodsStatusCode(sku.goodsStatus) || undefined,
    imageUrl: sku.imageUrl,
    categoryLevel1: sku.categoryLevel1,
    categoryLevel2: sku.categoryLevel2,
    categoryLevel3: sku.categoryLevel3,
    unit: sku.unit,
    cargoTypeCode: sku.cargoTypeCode,
    packagingTypeCode: sku.packagingTypeCode,
    isChemical: sku.isChemical ?? false,
    isDangerousGoods: sku.isDangerousGoods ?? false,
    skuStatus: sku.skuStatus ?? "DRAFT",
    batchManaged: sku.batchManaged,
    serialManaged: sku.serialManaged ?? false,
    fifoManaged: sku.fifoManaged ?? false,
    temperatureManaged: sku.temperatureManaged ?? false,
    tempMin: sku.tempMin,
    tempMax: sku.tempMax,
    tempUnit: sku.tempUnit ?? "摄氏度",
    expiryManaged: sku.expiryManaged,
    expiryUnit: sku.expiryUnit ?? "天",
    warningDays: sku.warningDays,
    safetyStock: sku.safetyStock,
    safetyStockUnit: sku.safetyStockUnit,
    pickPriority: sku.pickPriority,
    putawayPriority: sku.putawayPriority,
    forbiddenZones: sku.forbiddenZones,
    humidityMin: sku.humidityMin,
    humidityMax: sku.humidityMax,
    isFragile: sku.isFragile ?? false,
    isValuable: sku.isValuable ?? false,
    isColdChain: sku.isColdChain ?? false,
    stackingRequirement: sku.stackingRequirement,
    weightUnit: sku.weightUnit,
    volumeUnit: sku.volumeUnit,
    lengthUnit: sku.lengthUnit,
    widthUnit: ext.widthUnit ?? sku.lengthUnit,
    heightUnit: ext.heightUnit ?? sku.lengthUnit,
    baseWeight: sku.baseWeight,
    baseVolume: sku.baseVolume,
    length: sku.length,
    width: sku.width,
    height: sku.height,
    netWeight: sku.netWeight,
    grossWeight: sku.grossWeight,
    packagingSpec: sku.packagingSpec,
    cartonSpec: sku.cartonSpec,
    palletStandard: sku.palletStandard,
    dimensions: sku.dimensions,
    model: sku.model,
    style: sku.style,
    color: sku.color,
    material: sku.material,
    maxStock: sku.maxStock,
    minStock: sku.minStock,
    maxStockUnit: sku.maxStockUnit,
    minStockUnit: sku.minStockUnit,
    costPrice: sku.costPrice,
    salePrice: sku.salePrice,
    taxRate: sku.taxRate,
    costMethod: sku.costMethod,
    companyEntity: sku.companyEntity,
    remark: sku.remark,
    storageType: sku.storageType ?? "常温",
    temperatureControlType: sku.temperatureControlType,
    shelfLifeDays: sku.shelfLifeDays,
    extendedAttributes: {
      ...ext,
      qcScheme: qc
        ? {
            ...qc,
            inspectionItems:
              typeof qc.inspectionItems === "string"
                ? qc.inspectionItems.split(/[,，]/).map((s) => s.trim()).filter(Boolean)
                : qc.inspectionItems,
          }
        : undefined,
    },
  };
  for (const k of DG_FIELD_KEYS) {
    const val = dg[k as keyof typeof dg];
    if (val !== undefined && val !== null && val !== "") {
      form[k] = val;
    }
  }
  return form;
}

function buildDg(values: Record<string, unknown>) {
  const dg: Record<string, unknown> = {};
  for (const k of DG_FIELD_KEYS) {
    if (values[k] !== undefined && values[k] !== "") dg[k] = values[k];
  }
  return Object.keys(dg).length ? dg : undefined;
}

function normTagValue(v: unknown): string | undefined {
  if (Array.isArray(v)) return (v[0] as string) || undefined;
  return typeof v === "string" && v.trim() ? v : undefined;
}

function buildBody(v: Record<string, unknown>) {
  const ext = v.extendedAttributes as Record<string, unknown> | undefined;
  const qc = ext?.qcScheme as Record<string, unknown> | undefined;
  const extendedAttributes = {
    ...(ext ?? {}),
    widthUnit: v.widthUnit ?? v.lengthUnit,
    heightUnit: v.heightUnit ?? v.lengthUnit,
    qcScheme: qc
      ? {
          ...qc,
          inspectionItems: Array.isArray(qc.inspectionItems)
            ? (qc.inspectionItems as string[]).join("，")
            : qc.inspectionItems,
        }
      : ext?.qcScheme,
  };
  return {
    ownerId: v.ownerId,
    materialNo: v.materialNo,
    companyMaterialNo: (v.companyMaterialNo as string) || (v.materialNo as string),
    mnemonicCode: v.mnemonicCode,
    cargoCategory: v.cargoCategory,
    barcode: v.barcode ?? v.materialNo,
    nameCn: v.nameCn,
    nameEn: v.nameEn,
    subtitle: v.subtitle,
    spec: v.spec,
    brand: v.brand,
    goodsStatus: normalizeGoodsStatusCode(v.goodsStatus as string) || undefined,
    imageUrl: v.imageUrl,
    categoryLevel1: normTagValue(v.categoryLevel1),
    categoryLevel2: normTagValue(v.categoryLevel2),
    categoryLevel3: normTagValue(v.categoryLevel3),
    unit: v.unit ?? "件",
    cargoTypeCode: v.cargoTypeCode ?? "G",
    packagingTypeCode: v.packagingTypeCode,
    isChemical: v.isChemical ?? false,
    isDangerousGoods: v.isDangerousGoods,
    skuStatus: v.skuStatus ?? "DRAFT",
    batchManaged: v.batchManaged ?? false,
    serialManaged: v.serialManaged ?? false,
    fifoManaged: v.fifoManaged ?? false,
    temperatureManaged: v.temperatureManaged ?? false,
    tempMin: v.tempMin,
    tempMax: v.tempMax,
    tempUnit: v.tempUnit,
    expiryManaged: v.expiryManaged ?? false,
    expiryUnit: v.expiryUnit,
    warningDays: v.warningDays,
    safetyStock: v.safetyStock,
    safetyStockUnit: v.safetyStockUnit,
    pickPriority: v.pickPriority,
    putawayPriority: v.putawayPriority,
    forbiddenZones: v.forbiddenZones,
    humidityMin: v.humidityMin,
    humidityMax: v.humidityMax,
    isFragile: v.isFragile,
    isValuable: v.isValuable,
    isColdChain: v.isColdChain,
    stackingRequirement: v.stackingRequirement,
    weightUnit: v.weightUnit,
    volumeUnit: v.volumeUnit,
    lengthUnit: v.lengthUnit,
    baseWeight: v.baseWeight,
    baseVolume: v.baseVolume,
    length: v.length,
    width: v.width,
    height: v.height,
    netWeight: v.netWeight,
    grossWeight: v.grossWeight,
    packagingSpec: v.packagingSpec,
    cartonSpec: v.cartonSpec,
    palletStandard: v.palletStandard,
    dimensions: v.dimensions,
    model: v.model,
    style: v.style,
    color: v.color,
    material: v.material,
    maxStock: v.maxStock,
    minStock: v.minStock,
    maxStockUnit: v.maxStockUnit,
    minStockUnit: v.minStockUnit,
    costPrice: v.costPrice,
    salePrice: v.salePrice,
    taxRate: v.taxRate,
    costMethod: v.costMethod,
    companyEntity: v.companyEntity,
    remark: v.remark,
    storageType: v.storageType,
    temperatureControlType: v.temperatureControlType ?? v.storageType,
    shelfLifeDays: v.shelfLifeDays,
    extendedAttributes,
    dgAttributes: buildDg(v),
  };
}

export default function SkuPage() {
  const masterOptions = useSkuMasterOptions();
  const { colors } = useUiTheme();
  const [skus, setSkus] = useState<Sku[]>([]);
  const [owners, setOwners] = useState<Owner[]>([]);
  const [editing, setEditing] = useState<Sku | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [fullscreenValues, setFullscreenValues] = useState<Record<string, unknown>>({});
  const [queryExpanded, setQueryExpanded] = useState(true);
  const [query, setQuery] = useState<SkuQueryParams>({ ...EMPTY_QUERY });
  const [queryForm] = Form.useForm();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  const { selectedRowKeys, rowSelection, clearSelection, selectSingle, handleRowClick } =
    useTableRowSelection(skus, (s) => s.id);
  const selectedId = selectedRowKeys.length === 1 ? (selectedRowKeys[0] as string) : null;

  const categoryOptions = useProductCategoryOptions();
  const unitConfig = useUnitConfigOptions();
  const isDangerousGoods = Form.useWatch("isDangerousGoods", form);
  const msdsFileUrl = Form.useWatch("msdsFileUrl", form);
  const msdsFileName = Form.useWatch("msdsFileName", form);

  const load = useCallback(async (q: SkuQueryParams = query) => {
    setLoading(true);
    try {
      const [skuRes, ownerRes] = await Promise.all([
        masterApi.listSkus(q),
        masterApi.listOwners(),
      ]);
      setSkus(skuRes.data);
      setOwners(ownerRes.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    load();
  }, []);

  function runQuery() {
    const v = queryForm.getFieldsValue();
    const next = { ...EMPTY_QUERY, ...v };
    setQuery(next);
    load(next);
  }

  function resetQuery() {
    queryForm.resetFields();
    setQuery({ ...EMPTY_QUERY });
    load({ ...EMPTY_QUERY });
  }

  function defaultUnitFields() {
    return {
      weightUnit: firstUnitValue(unitConfig.weightUnits, "kg"),
      volumeUnit: firstUnitValue(unitConfig.volumeUnits, "L"),
      lengthUnit: firstUnitValue(unitConfig.lengthUnits, "m"),
      widthUnit: firstUnitValue(unitConfig.lengthUnits, "m"),
      heightUnit: firstUnitValue(unitConfig.lengthUnits, "m"),
      tempUnit: firstUnitValue(unitConfig.tempUnits, "°C"),
      expiryUnit: firstUnitValue(unitConfig.timeUnits, "d"),
      safetyStockUnit: firstUnitValue(unitConfig.stockUnits, "pcs"),
      maxStockUnit: firstUnitValue(unitConfig.stockUnits, "pcs"),
      extendedAttributes: {
        stockManaged: false,
        stackingManaged: false,
        warningDaysUnit: firstUnitValue(unitConfig.timeUnits, "d"),
      },
    };
  }

  function startCreate() {
    setEditing(null);
    clearSelection();
    setDetailOpen(true);
    form.resetFields();
    form.setFieldsValue({
      batchManaged: false,
      serialManaged: false,
      fifoManaged: false,
      expiryManaged: false,
      temperatureManaged: false,
      isDangerousGoods: false,
      isValuable: false,
      isFragile: false,
      skuStatus: "DRAFT",
      cargoTypeCode: "G",
      unit: "件",
      storageType: "常温",
      ...defaultUnitFields(),
    });
  }

  function normalizeSkuUnits(values: Record<string, unknown>) {
    const all = flattenUnitOptions(unitConfig);
    const unitFields = [
      "weightUnit",
      "volumeUnit",
      "lengthUnit",
      "widthUnit",
      "heightUnit",
      "tempUnit",
      "expiryUnit",
      "safetyStockUnit",
      "maxStockUnit",
      "minStockUnit",
      "packagingTypeCode",
    ] as const;
    for (const key of unitFields) {
      if (values[key]) values[key] = resolveUnitValue(all, values[key] as string);
    }
    const ext = values.extendedAttributes as Record<string, unknown> | undefined;
    if (ext?.warningDaysUnit) {
      ext.warningDaysUnit = resolveUnitValue(all, ext.warningDaysUnit as string);
    }
    const pack = ext?.packagingConversions as Record<string, Record<string, unknown>> | undefined;
    if (pack) {
      for (const level of Object.values(pack)) {
        if (level?.fromUnit) level.fromUnit = resolveUnitValue(all, level.fromUnit as string);
        if (level?.toUnit) level.toUnit = resolveUnitValue(all, level.toUnit as string);
      }
    }
  }

  function startEdit(sku: Sku) {
    setEditing(sku);
    selectSingle(sku.id);
    setDetailOpen(true);
    const formValues = skuToForm(sku);
    normalizeSkuUnits(formValues);
    form.setFieldsValue(formValues);
  }

  function closeDetail() {
    setDetailOpen(false);
    setEditing(null);
    clearSelection();
    form.resetFields();
  }

  function onMaterialNoChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (!editing) {
      form.setFieldValue("companyMaterialNo", e.target.value);
    }
  }

  function applyMsdsResult(result: MsdsParseResult) {
    const patch: Record<string, unknown> = {};
    if (result.nameCn) patch.nameCn = result.nameCn;
    if (result.nameEn) patch.nameEn = result.nameEn;
    if (result.unNo || result.hStatements) patch.isDangerousGoods = true;
    const dgMap: Record<string, keyof MsdsParseResult> = {
      casNo: "casNo",
      ghsHazardCategories: "ghsHazardCategories",
      ghsHazardItems: "ghsHazardItems",
      ghsHazardClasses: "ghsHazardClasses",
      pictogramCodes: "pictogramCodes",
      pictogramNames: "pictogramNames",
      signalWord: "signalWord",
      ghsCategory: "ghsCategory",
      hStatements: "hStatements",
      pStatements: "pStatements",
      hazardSummary: "hazardSummary",
      unNo: "unNo",
      psn: "psn",
      dgClass: "dgClass",
      pg: "pg",
      physicalForm: "physicalForm",
      flashPoint: "flashPoint",
      boilingPoint: "boilingPoint",
      density: "density",
      densityUnit: "densityUnit",
      sadtSapt: "sadtSapt",
      criticalQty: "criticalQty",
      storageZone: "storageZone",
      storageConditions: "storageConditions",
      stackingLimit: "stackingLimit",
      emergencyMeasures: "emergencyMeasures",
      mixingTaboo: "mixingTaboo",
      fireFightingMeasures: "fireFightingMeasures",
      fireRisk: "fireRisk",
      msdsFileUrl: "msdsFileUrl",
      msdsFileName: "msdsFileName",
      msdsParseStatus: "msdsParseStatus",
      msdsRevisionDate: "msdsRevisionDate",
    };
    for (const [field, key] of Object.entries(dgMap)) {
      const val = result[key];
      if (val !== undefined && val !== "") patch[field] = val;
    }
    form.setFieldsValue(patch);
  }

  async function handleSave(submitStatus?: string) {
    const v = await form.validateFields();
    const body = buildBody(v);
    if (submitStatus) body.skuStatus = submitStatus;
    try {
      if (editing) {
        await masterApi.updateSku(editing.id, body);
        message.success(submitStatus === "SUBMITTED" ? "SKU 已提交" : "SKU 已保存");
      } else {
        await masterApi.createSku(body);
        message.success("SKU 已创建");
      }
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  async function handleListSubmit() {
    const sku = skus.find((s) => s.id === selectedId);
    if (!sku) {
      message.warning("请先选择一条 SKU");
      return;
    }
    if (sku.skuStatus === "APPROVED") {
      message.warning("已审核数据不可重复提交");
      return;
    }
    if (sku.skuStatus === "SUBMITTED") {
      message.warning("该 SKU 已提交审核");
      return;
    }
    await masterApi.updateSku(sku.id, { skuStatus: "SUBMITTED" });
    message.success("已提交审核");
    load();
  }

  async function handleRevert() {
    if (!editing) return;
    await masterApi.updateSku(editing.id, { skuStatus: "DRAFT" });
    form.setFieldValue("skuStatus", "DRAFT");
    message.success("已退回初始状态");
    load();
  }

  async function handleDelete() {
    const targets = selectedRowKeys as string[];
    if (!targets.length) {
      message.warning("请先选择 SKU");
      return;
    }
    try {
      for (const id of targets) {
        await masterApi.deleteSku(id);
      }
      message.success(targets.length > 1 ? `已删除 ${targets.length} 条 SKU` : "SKU 已删除");
      if (editing && targets.includes(editing.id)) closeDetail();
      clearSelection();
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  function exportCsv() {
    const rows = skus.filter((s) => !selectedId || s.id === selectedId);
    if (!rows.length) {
      message.warning("无数据可导出");
      return;
    }
    const header = ["货主物料号", "我司物料号", "中文品名", "英文品名", "助记码", "货物类别", "状态"];
    const lines = rows.map((s) =>
      [
        s.materialNo,
        s.companyMaterialNo,
        s.nameCn,
        s.nameEn,
        s.mnemonicCode ?? "",
        s.cargoCategory ?? "",
        SKU_STATUS_LABELS[s.skuStatus ?? "DRAFT"],
      ]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob(["\uFEFF" + [header.join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `sku_export_${Date.now()}.csv`;
    a.click();
  }

  const importProps: UploadProps = {
    accept: ".csv",
    showUploadList: false,
    beforeUpload: async (file) => {
      const text = await file.text();
      const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
      if (lines.length < 2) {
        message.error("CSV 无有效数据");
        return false;
      }
      const owner = owners[0];
      if (!owner) {
        message.error("请先创建货主");
        return false;
      }
      let ok = 0;
      for (const line of lines.slice(1)) {
        const cols =
          line.match(/("([^"]|"")*"|[^,]+)/g)?.map((c) => c.replace(/^"|"$/g, "").replace(/""/g, '"')) ?? [];
        if (cols.length < 4) continue;
        try {
          await masterApi.createSku({
            ownerId: owner.id,
            materialNo: cols[0],
            companyMaterialNo: cols[1] || cols[0],
            nameCn: cols[2],
            nameEn: cols[3],
            barcode: cols[0],
            unit: "件",
            cargoTypeCode: "G",
            mnemonicCode: cols[4],
            cargoCategory: cols[5],
          });
          ok++;
        } catch {
          /* skip dup */
        }
      }
      message.success(`导入完成，成功 ${ok} 条`);
      load();
      return false;
    },
  };

  const ghsPanels = useMemo(
    () => [
      {
        key: "ghs-core",
        label: "GHS 核心分类",
        children: (
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="ghsHazardCategories" label="GHS 危险大类">
                <Select mode="tags" options={GHS_HAZARD_CATEGORIES.map((v) => ({ value: v, label: v }))} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="ghsHazardItems" label="GHS 危险项别">
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="ghsHazardClasses" label="GHS 危险类别">
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="pictogramCodes" label="象形图编码">
                <Select mode="tags" options={GHS_PICTOGRAMS.map((p) => ({ value: p.code, label: `${p.code} ${p.name}` }))} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="pictogramNames" label="象形图名称">
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="signalWord" label="信号词">
                <Select allowClear options={SIGNAL_WORDS} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="hStatements" label="危险性说明 (H码)">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="pStatements" label="防范说明 (P码)">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="hazardSummary" label="危险特性简述">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
          </Row>
        ),
      },
      {
        key: "transport",
        label: "危化品运输 & 包装",
        children: (
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="dgClass" label="危险货物类别" rules={[{ required: !!isDangerousGoods }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="unNo" label="UN 编号" rules={[{ required: !!isDangerousGoods }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="psn" label="正式运输名称">
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="pg" label="包装类别" rules={[{ required: !!isDangerousGoods }]}>
                <Select allowClear options={PACKAGING_GROUPS} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="physicalForm" label="物理形态" rules={[{ required: !!isDangerousGoods }]}>
                <Select allowClear options={PHYSICAL_FORMS.map((v) => ({ value: v, label: v }))} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="flashPoint" label="闪点">
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="boilingPoint" label="沸点">
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="sadtSapt" label="SADT/SAPT">
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="density" label="密度">
                <InputNumber style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="densityUnit" label="密度单位">
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="criticalQty" label="临界量(吨)">
                <InputNumber style={{ width: "100%" }} min={0} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="casNo" label="CAS NO">
                <Input />
              </Form.Item>
            </Col>
          </Row>
        ),
      },
      {
        key: "storage",
        label: "仓库储存 & 作业管控",
        children: (
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="storageZone" label="储存分区">
                <Select allowClear options={STORAGE_ZONES.map((v) => ({ value: v, label: v }))} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="mixingTaboo" label="储存禁忌">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="storageConditions" label="温湿度要求">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="stackingLimit" label="堆码限制">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="handlingRequirements" label="装卸要求">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="ppeRequirements" label="个人防护要求">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="emergencyMeasures" label="应急处置">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="fireFightingMeasures" label="消防措施">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
          </Row>
        ),
      },
      {
        key: "fire",
        label: "重点危险信息",
        children: (
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="fireRisk" label="火灾危险性">
                <Select allowClear showSearch options={FIRE_RISKS.map((v) => ({ value: v, label: v }))} />
              </Form.Item>
            </Col>
          </Row>
        ),
      },
    ],
    [isDangerousGoods],
  );

  const materialSection = (
    <Row gutter={12}>
      <Col span={8}>
        <SkuRequiredItem name="ownerId" label="货主">
          <Select
            showSearch
            optionFilterProp="label"
            disabled={!!editing}
            options={owners.map((o) => ({ value: o.id, label: `${o.code} ${o.name}` }))}
          />
        </SkuRequiredItem>
      </Col>
      <Col span={8}>
        <SkuRequiredItem name="materialNo" label="货主物料号">
          <Input disabled={!!editing} onChange={onMaterialNoChange} />
        </SkuRequiredItem>
      </Col>
      <Col span={8}>
        <Form.Item name="companyMaterialNo" label="我司物料号" tooltip="系统唯一，新建时默认等于货主物料号">
          <Input disabled={!!editing} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <SkuRequiredItem name="nameCn" label="中文品名">
          <Input />
        </SkuRequiredItem>
      </Col>
      <Col span={8}>
        <SkuRequiredItem name="nameEn" label="英文品名">
          <Input />
        </SkuRequiredItem>
      </Col>
      <Col span={8}>
        <Form.Item name="brand" label="品牌">
          <Select allowClear showSearch mode="tags" maxCount={1} options={opts(masterOptions.brands)} placeholder="可选择或输入" />
        </Form.Item>
      </Col>
      <Col span={24}>
        <CategoryTripleFieldSection form={form} categoryOptions={categoryOptions} />
      </Col>
      <Col span={8}>
        <Form.Item name="imageUrl" label="商品图片">
          <SkuImageUpload />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="isDangerousGoods" label="是否危险品" valuePropName="checked">
          <Switch checkedChildren="Y" unCheckedChildren="N" />
        </Form.Item>
      </Col>
      <Form.Item name="cargoTypeCode" hidden initialValue="G">
        <Input />
      </Form.Item>
      <Form.Item name="skuStatus" hidden initialValue="DRAFT">
        <Input />
      </Form.Item>
      <Form.Item name="barcode" hidden>
        <Input />
      </Form.Item>
      <Form.Item name="unit" hidden initialValue="件">
        <Input />
      </Form.Item>
    </Row>
  );

  const basicSection = (
    <Row gutter={12}>
      <Col span={8}>
        <SkuRequiredItem name="weightUnit" label="重量单位">
          <Select showSearch allowClear optionFilterProp="label" options={unitSelectOptions(unitConfig.weightUnits)} loading={unitConfig.loading} placeholder="选择单位" />
        </SkuRequiredItem>
      </Col>
      <Col span={8}>
        <SkuRequiredItem name="volumeUnit" label="体积单位">
          <Select showSearch allowClear optionFilterProp="label" options={unitSelectOptions(unitConfig.volumeUnits)} loading={unitConfig.loading} placeholder="选择单位" />
        </SkuRequiredItem>
      </Col>
      <Col span={8}>
        <SkuRequiredItem name="lengthUnit" label="长度单位">
          <Select showSearch allowClear optionFilterProp="label" options={unitSelectOptions(unitConfig.lengthUnits)} loading={unitConfig.loading} placeholder="选择单位" />
        </SkuRequiredItem>
      </Col>
      <Col span={8}>
        <SkuRequiredItem name="widthUnit" label="宽度单位">
          <Select showSearch allowClear optionFilterProp="label" options={unitSelectOptions(unitConfig.lengthUnits)} loading={unitConfig.loading} placeholder="选择单位" />
        </SkuRequiredItem>
      </Col>
      <Col span={8}>
        <SkuRequiredItem name="heightUnit" label="高度单位">
          <Select showSearch allowClear optionFilterProp="label" options={unitSelectOptions(unitConfig.lengthUnits)} loading={unitConfig.loading} placeholder="选择单位" />
        </SkuRequiredItem>
      </Col>
      <Col span={8}>
        <SkuRequiredItem name="packagingTypeCode" label="包装类型">
          <Select allowClear showSearch optionFilterProp="label" options={unitSelectOptions(unitConfig.packagingTypeUnits)} loading={unitConfig.loading} placeholder="选择包装类型" />
        </SkuRequiredItem>
      </Col>
      <Col span={8}>
        <Form.Item name="model" label="型号">
          <Input placeholder="默认无" />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="style" label="款式">
          <Input placeholder="默认无" />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="color" label="颜色">
          <Input placeholder="默认无" />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="material" label="材质">
          <Input placeholder="默认无" />
        </Form.Item>
      </Col>
    </Row>
  );

  const controlSection = (
    <Row gutter={16}>
      {(
        [
          ["monitoredChemical", "监控化学品"],
          ["specialControlled", "特别管控"],
          ["keySupervised", "重点监管化学品"],
          ["isMixture", "混合物"],
          ["explosivePrecursor", "易制爆"],
          ["drugPrecursor", "易制毒"],
          ["highlyToxic", "剧毒品"],
          ["isRepackaged", "是否分装"],
        ] as const
      ).map(([name, label]) => (
        <Col span={8} key={name}>
          <Form.Item name={name} label={label} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Col>
      ))}
    </Row>
  );

  const detailSections = useMemo(
    () => [
      { key: "material", label: "物料信息", children: materialSection },
      { key: "basic", label: "基础信息", children: basicSection },
      ...(isDangerousGoods
        ? [
            {
              key: "ghs",
              label: "危险品 GHS 信息",
              children: (
                <>
                  <MsdsPanel onApply={applyMsdsResult} msdsFileUrl={msdsFileUrl} msdsFileName={msdsFileName} />
                  <AppCollapse items={ghsPanels} defaultActiveKey={["ghs-core", "transport"]} />
                </>
              ),
            },
            { key: "control", label: "管控属性", children: controlSection },
          ]
        : []),
      { key: "inventory", label: "库存管控", children: <InventoryControlSection options={masterOptions} form={form} unitConfig={unitConfig} /> },
      { key: "warehouse", label: "作业管控", children: <OpsControlSection options={masterOptions} form={form} unitConfig={unitConfig} /> },
      { key: "packaging", label: "包装规格", children: <PackagingSpecsFormSection options={masterOptions} form={form} unitConfig={unitConfig} /> },
      { key: "finance", label: "计费属性", children: <BillingSection options={masterOptions} /> },
      { key: "qcScheme", label: "质检方案", children: <QcSchemeSection options={masterOptions} /> },
    ],
    [isDangerousGoods, ghsPanels, masterOptions, msdsFileUrl, msdsFileName, materialSection, basicSection, controlSection, form, unitConfig, categoryOptions],
  );

  const selectedSku = skus.find((s) => s.id === selectedId);
  const submitDisabled =
    !selectedSku || selectedSku.skuStatus === "APPROVED" || selectedSku.skuStatus === "SUBMITTED";

  return (
    <div className="sku-page">
      <div className="sku-query-toolbar">
        <div className="sku-query-toolbar-left">
          <CollapsibleTitleBar
            title="SKU信息查询"
            expanded={queryExpanded}
            onToggle={() => setQueryExpanded(!queryExpanded)}
            toggleTitle={queryExpanded ? "收起查询条件" : "展开查询条件"}
          />
        </div>
        <Space wrap size={8}>
          <QueryButton title="查询" onClick={runQuery} />
          <ResetButton title="重置" onClick={resetQuery} />
          <Upload {...importProps}>
            <ImportButton title="导入" />
          </Upload>
          <ExportButton title="导出" onClick={exportCsv} />
        </Space>
      </div>

      {queryExpanded && (
        <div className="sku-query-fields-panel">
          <Form form={queryForm} className="sku-query-fields" layout="vertical">
            <Row gutter={12} className="query-fields-row">
              <Col>
                <Form.Item name="ownerId" label="货主">
                  <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    size="small"
                    options={owners.map((o) => ({ value: o.id, label: `${o.code} ${o.name}` }))}
                  />
                </Form.Item>
              </Col>
              <Col>
                <Form.Item name="materialNo" label="货主物料号">
                  <Input allowClear size="small" onPressEnter={runQuery} />
                </Form.Item>
              </Col>
              <Col>
                <Form.Item name="companyMaterialNo" label="我司物料号">
                  <Input allowClear size="small" onPressEnter={runQuery} />
                </Form.Item>
              </Col>
              <Col>
                <Form.Item name="nameCn" label="中文名称">
                  <Input allowClear size="small" onPressEnter={runQuery} />
                </Form.Item>
              </Col>
              <Col>
                <Form.Item name="nameEn" label="英文名称">
                  <Input allowClear size="small" onPressEnter={runQuery} />
                </Form.Item>
              </Col>
              <Col>
                <Form.Item name="mnemonicCode" label="助记码">
                  <Input allowClear size="small" onPressEnter={runQuery} />
                </Form.Item>
              </Col>
              <Col>
                <Form.Item name="cargoCategory" label="货物类别">
                  <Input allowClear size="small" onPressEnter={runQuery} />
                </Form.Item>
              </Col>
              <Col>
                <Form.Item name="brand" label="品牌">
                  <Input allowClear size="small" onPressEnter={runQuery} />
                </Form.Item>
              </Col>
              <Col>
                <Form.Item name="skuStatus" label="状态">
                  <Select
                    allowClear
                    size="small"
                    placeholder="全部"
                    options={Object.entries(SKU_STATUS_LABELS).map(([value, label]) => ({ value, label }))}
                  />
                </Form.Item>
              </Col>
              <Col>
                <Form.Item name="keyword" label="关键字">
                  <Input allowClear size="small" placeholder="模糊搜索" onPressEnter={runQuery} />
                </Form.Item>
              </Col>
            </Row>
          </Form>
        </div>
      )}

      <div className="sku-work-area">
        <ResizableSplit
          className="resizable-split-fill"
          defaultLeftPct={38}
          minLeftPx={300}
          minRightPx={380}
          left={
            <Card
              className="panel-fill-card"
              title="SKU 列表"
              size="small"
              extra={
                <Space size={2}>
                  <Button
                    type="text"
                    size="small"
                    icon={<SendOutlined />}
                    title="提交"
                    disabled={submitDisabled}
                    onClick={handleListSubmit}
                  />
                  <Button type="text" size="small" icon={<PlusOutlined />} title="新建" onClick={startCreate} />
                  <Button
                    type="text"
                    size="small"
                    icon={<EditOutlined />}
                    title="编辑"
                    disabled={selectedRowKeys.length !== 1}
                    onClick={() => {
                      if (selectedSku) startEdit(selectedSku);
                    }}
                  />
                  <Popconfirm
                    title={
                      selectedRowKeys.length > 1
                        ? `确认删除选中的 ${selectedRowKeys.length} 条 SKU？`
                        : "确认删除所选 SKU？"
                    }
                    onConfirm={() => handleDelete()}
                    disabled={!selectedRowKeys.length}
                  >
                    <Button
                      type="text"
                      size="small"
                      icon={<MinusOutlined />}
                      title="删除"
                      danger
                      disabled={!selectedRowKeys.length}
                    />
                  </Popconfirm>
                </Space>
              }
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
                    loading={loading}
                    dataSource={skus}
                    size="small"
                    pagination={{ pageSize: 15, size: "small" }}
                    scroll={{ x: "max-content", y: scrollY }}
                    rowSelection={rowSelection}
                    onRow={(r) => ({
                      onClick: (e) => {
                        const multi = e.shiftKey || e.ctrlKey || e.metaKey;
                        handleRowClick(r, e);
                        if (!multi) startEdit(r);
                      },
                      style: {
                        cursor: "pointer",
                        background: selectedRowKeys.includes(r.id) ? colors.selectedRow : undefined,
                      },
                    })}
                    columns={skuListColumns(owners)}
                  />
                )}
              </FlexTableHost>
            </Card>
          }
          right={
            <div className="panel-fill-pane">
              {detailOpen ? (
                <Card
                  className="panel-fill-card"
                  size="small"
                  title={editing ? `编辑 SKU · ${editing.materialNo}` : "新建 SKU"}
                  styles={{ body: { padding: "8px 16px", display: "flex", flexDirection: "column", minHeight: 0, flex: 1 } }}
                >
                  <div className="sku-detail-header">
                    <span className="sku-detail-title">
                      {editing ? `${editing.nameCn}` : "填写 SKU 信息"}
                    </span>
                    <Space wrap size={8}>
                      <Button type="primary" size="small" icon={<SaveOutlined />} title="保存" onClick={() => handleSave()} />
                      <Button size="small" onClick={() => handleSave("SUBMITTED")}>
                        提交
                      </Button>
                      <Button
                        size="small"
                        icon={<ReloadOutlined />}
                        title="重置"
                        onClick={() => {
                          form.resetFields();
                          if (editing) form.setFieldsValue(skuToForm(editing));
                          else startCreate();
                        }}
                      />
                      <Button
                        size="small"
                        disabled={!editing || editing.skuStatus === "DRAFT"}
                        onClick={handleRevert}
                      >
                        退回
                      </Button>
                      <Button
                        size="small"
                        icon={<FullscreenOutlined />}
                        title="全屏查看"
                        disabled={!editing}
                        onClick={() => {
                          setFullscreenValues(form.getFieldsValue(true));
                          setFullscreenOpen(true);
                        }}
                      />
                      <Button size="small" icon={<CloseOutlined />} title="关闭" onClick={closeDetail} />
                    </Space>
                  </div>
                  <div className="sku-detail-scroll sku-detail-form">
                    <Form form={form} layout="vertical" requiredMark={false} className="sku-detail-form">
                      <AppCollapse
                        items={detailSections}
                        defaultActiveKey={["material", "basic", "inventory"]}
                      />
                      <Form.Item name="msdsFileUrl" hidden>
                        <Input />
                      </Form.Item>
                      <Form.Item name="msdsFileName" hidden>
                        <Input />
                      </Form.Item>
                      <Form.Item name="msdsParseStatus" hidden>
                        <Input />
                      </Form.Item>
                      <Form.Item name="msdsRevisionDate" hidden>
                        <Input />
                      </Form.Item>
                    </Form>
                  </div>
                </Card>
              ) : (
                <Card
                  className="panel-fill-card"
                  size="small"
                  title="SKU 详情"
                  styles={{ body: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" } }}
                >
                  <div className="sku-empty-hint">请点击列表「+」或选择 SKU 进行编辑</div>
                </Card>
              )}
            </div>
          }
        />
      </div>

      <SkuFullscreenView
        open={fullscreenOpen}
        onClose={() => setFullscreenOpen(false)}
        sku={editing}
        formValues={fullscreenValues}
        ownerName={owners.find((o) => o.id === form.getFieldValue("ownerId"))?.name}
      />
    </div>
  );
}
