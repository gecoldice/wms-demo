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
import { macaronColors } from "../../theme";
import {
  masterApi,
  type DictItem,
  type MsdsParseResult,
  type Owner,
  type Sku,
  type SkuQueryParams,
} from "./api";
import MsdsPanel from "./MsdsPanel";
import SkuFullscreenView from "./SkuFullscreenView";
import SkuImageUpload from "./SkuImageUpload";
import {
  BarcodeRuleSection,
  BatchAttributesSection,
  FinanceSection,
  InventoryControlSection,
  MaterialCategorySection,
  PackagingLogisticsSection,
  PackagingSpecsSection,
  QcSchemeSection,
  UnitsSection,
  WarehouseOpsSection,
} from "./SkuExtendedSections";
import {
  CARGO_CATEGORIES,
  DG_FIELD_KEYS,
  FIRE_RISKS,
  GHS_HAZARD_CATEGORIES,
  GHS_PICTOGRAMS,
  PACKAGING_GROUPS,
  PHYSICAL_FORMS,
  SIGNAL_WORDS,
  SKU_STATUS_LABELS,
  STORAGE_ZONES,
  deriveStorageType,
} from "./sku-ghs-options";
import { skuListColumns } from "./sku-list-columns";
import { opts, useSkuMasterOptions } from "./sku-master-config";
import { buildStatusSelectOptions, normalizeGoodsStatusCode } from "./status-code-resolver";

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

function buildBody(v: Record<string, unknown>) {
  const ext = v.extendedAttributes as Record<string, unknown> | undefined;
  const qc = ext?.qcScheme as Record<string, unknown> | undefined;
  const extendedAttributes = ext
    ? {
        ...ext,
        qcScheme: qc
          ? {
              ...qc,
              inspectionItems: Array.isArray(qc.inspectionItems)
                ? (qc.inspectionItems as string[]).join("，")
                : qc.inspectionItems,
            }
          : undefined,
      }
    : undefined;
  return {
    ownerId: v.ownerId,
    materialNo: v.materialNo,
    companyMaterialNo: v.companyMaterialNo,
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
    categoryLevel1: v.categoryLevel1,
    categoryLevel2: v.categoryLevel2,
    categoryLevel3: v.categoryLevel3,
    unit: v.unit,
    cargoTypeCode: v.cargoTypeCode ?? "G",
    packagingTypeCode: v.packagingTypeCode,
    isChemical: v.isChemical ?? false,
    isDangerousGoods: v.isDangerousGoods,
    skuStatus: v.skuStatus ?? "DRAFT",
    batchManaged: v.batchManaged,
    serialManaged: v.serialManaged,
    fifoManaged: v.fifoManaged ?? false,
    temperatureManaged: v.temperatureManaged,
    tempMin: v.tempMin,
    tempMax: v.tempMax,
    tempUnit: v.tempUnit,
    expiryManaged: v.expiryManaged,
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
  const [skus, setSkus] = useState<Sku[]>([]);
  const [owners, setOwners] = useState<Owner[]>([]);
  const [packagingTypes, setPackagingTypes] = useState<DictItem[]>([]);
  const [editing, setEditing] = useState<Sku | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [fullscreenValues, setFullscreenValues] = useState<Record<string, unknown>>({});
  const [queryExpanded, setQueryExpanded] = useState(true);
  const [query, setQuery] = useState<SkuQueryParams>({ ...EMPTY_QUERY });
  const [queryForm] = Form.useForm();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  const isDangerousGoods = Form.useWatch("isDangerousGoods", form);
  const temperatureManaged = Form.useWatch("temperatureManaged", form);
  const expiryManaged = Form.useWatch("expiryManaged", form);
  const msdsFileUrl = Form.useWatch("msdsFileUrl", form);
  const msdsFileName = Form.useWatch("msdsFileName", form);

  const load = useCallback(async (q: SkuQueryParams = query) => {
    setLoading(true);
    try {
      const [skuRes, ownerRes, pkgRes] = await Promise.all([
        masterApi.listSkus(q),
        masterApi.listOwners(),
        masterApi.listDict("packaging-types"),
      ]);
      setSkus(skuRes.data);
      setOwners(ownerRes.data);
      setPackagingTypes(pkgRes.data);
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

  function startCreate() {
    setEditing(null);
    setSelectedId(null);
    setDetailOpen(true);
    form.resetFields();
    form.setFieldsValue({
      batchManaged: true,
      fifoManaged: false,
      expiryManaged: false,
      isChemical: false,
      isDangerousGoods: false,
      temperatureManaged: false,
      skuStatus: "DRAFT",
      cargoTypeCode: "G",
      unit: "件",
      tempUnit: "摄氏度",
      expiryUnit: "天",
      storageType: "常温",
      weightUnit: "千克",
      volumeUnit: "升",
      lengthUnit: "米",
      maxStockUnit: "KG",
      minStockUnit: "KG",
    });
  }

  function startEdit(sku: Sku) {
    setEditing(sku);
    setSelectedId(sku.id);
    setDetailOpen(true);
    form.setFieldsValue(skuToForm(sku));
  }

  function closeDetail() {
    setDetailOpen(false);
    setEditing(null);
    setSelectedId(null);
    form.resetFields();
  }

  function onMaterialNoChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (!editing) {
      form.setFieldValue("companyMaterialNo", e.target.value);
    }
  }

  function onTemperatureChange() {
    const managed = form.getFieldValue("temperatureManaged");
    if (!managed) {
      form.setFieldsValue({ storageType: "常温", tempMin: undefined, tempMax: undefined });
      return;
    }
    const st = deriveStorageType(true, form.getFieldValue("tempMin"), form.getFieldValue("tempMax"));
    form.setFieldValue("storageType", st);
    form.setFieldValue("temperatureControlType", st);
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

  async function handleDelete(id?: string) {
    const target = id ?? selectedId;
    if (!target) {
      message.warning("请先选择一条 SKU");
      return;
    }
    try {
      await masterApi.deleteSku(target);
      message.success("SKU 已删除");
      if (editing?.id === target || selectedId === target) closeDetail();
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
    <Row gutter={16}>
      <Col span={12}>
        <Form.Item name="ownerId" label="货主" rules={[{ required: true }]}>
          <Select
            showSearch
            optionFilterProp="label"
            disabled={!!editing}
            options={owners.map((o) => ({ value: o.id, label: `${o.code} ${o.name}` }))}
          />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item name="materialNo" label="货主物料号" rules={[{ required: true }]}>
          <Input disabled={!!editing} onChange={onMaterialNoChange} />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item
          name="companyMaterialNo"
          label="我司物料号"
          rules={[{ required: true }]}
          tooltip="系统唯一，新建时默认等于货主物料号"
        >
          <Input disabled={!!editing} />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item name="nameCn" label="中文品名" rules={[{ required: true }]}>
          <Input />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item name="nameEn" label="英文品名" rules={[{ required: true }]}>
          <Input />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item name="subtitle" label="商品副标题">
          <Input placeholder="可选" />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item name="brand" label="品牌">
          <Select allowClear showSearch mode="tags" maxCount={1} options={opts(masterOptions.brands)} placeholder="可选择或输入" />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item name="categoryLevel1" label="商品分类（一级）">
          <Input placeholder="一级分类" />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item name="categoryLevel2" label="商品分类（二级）">
          <Input placeholder="二级分类" />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item name="categoryLevel3" label="商品分类（三级）">
          <Input placeholder="三级分类" />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item name="spec" label="规格型号">
          <Input placeholder="规格型号" />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item name="goodsStatus" label="状态">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="选择状态编码"
            options={buildStatusSelectOptions()}
          />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item name="cargoCategory" label="货物类别">
          <Select
            showSearch
            allowClear
            options={CARGO_CATEGORIES.map((v) => ({ value: v, label: v }))}
            placeholder="可选择或输入"
            mode="tags"
            maxCount={1}
          />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item name="mnemonicCode" label="助记码">
          <Input />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item name="barcode" label="条码/二维码" rules={[{ required: true }]}>
          <Input />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item name="imageUrl" label="商品图片">
          <SkuImageUpload />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="isChemical" label="是否化工品" valuePropName="checked" rules={[{ required: true, message: "请选择" }]}>
          <Switch checkedChildren="Y" unCheckedChildren="N" />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="isDangerousGoods" label="是否危险品" valuePropName="checked" rules={[{ required: true, message: "请选择" }]}>
          <Switch checkedChildren="Y" unCheckedChildren="N" />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="batchManaged" label="是否批次管理" valuePropName="checked" rules={[{ required: true, message: "请选择" }]}>
          <Switch checkedChildren="Y" unCheckedChildren="N" />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="fifoManaged" label="是否先进先出" valuePropName="checked" rules={[{ required: true, message: "请选择" }]}>
          <Switch checkedChildren="Y" unCheckedChildren="N" />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="temperatureManaged" label="是否温控管理" valuePropName="checked" rules={[{ required: true, message: "请选择" }]}>
          <Switch checkedChildren="Y" unCheckedChildren="N" onChange={onTemperatureChange} />
        </Form.Item>
      </Col>
      {temperatureManaged && (
        <>
          <Col span={6}>
            <Form.Item name="tempMin" label="温度下限(℃)">
              <InputNumber style={{ width: "100%" }} onChange={onTemperatureChange} />
            </Form.Item>
          </Col>
          <Col span={6}>
            <Form.Item name="tempMax" label="温度上限(℃)">
              <InputNumber style={{ width: "100%" }} onChange={onTemperatureChange} />
            </Form.Item>
          </Col>
          <Col span={6}>
            <Form.Item name="tempUnit" label="温度单位">
              <Select options={[{ value: "摄氏度", label: "摄氏度" }]} />
            </Form.Item>
          </Col>
          <Col span={6}>
            <Form.Item name="storageType" label="温藏类型">
              <Input readOnly />
            </Form.Item>
          </Col>
        </>
      )}
      <Col span={8}>
        <Form.Item name="expiryManaged" label="是否有效期管理" valuePropName="checked" rules={[{ required: true, message: "请选择" }]}>
          <Switch checkedChildren="Y" unCheckedChildren="N" />
        </Form.Item>
      </Col>
      {expiryManaged && (
        <>
          <Col span={8}>
            <Form.Item name="shelfLifeDays" label="有效期天数">
              <InputNumber style={{ width: "100%" }} min={0} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="expiryUnit" label="有效期单位" rules={[{ required: true }]}>
              <Select options={opts(masterOptions.expiryUnits)} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="warningDays" label="效期预警天数">
              <InputNumber style={{ width: "100%" }} min={0} />
            </Form.Item>
          </Col>
        </>
      )}
      {!temperatureManaged && (
        <Col span={8}>
          <Form.Item name="storageType" label="温藏类型">
            <Input readOnly value="常温" />
          </Form.Item>
        </Col>
      )}
      <Form.Item name="cargoTypeCode" hidden initialValue="G">
        <Input />
      </Form.Item>
      <Form.Item name="skuStatus" hidden initialValue="DRAFT">
        <Input />
      </Form.Item>
    </Row>
  );

  const basicSection = (
    <Row gutter={16}>
      <Col span={8}>
        <Form.Item name="weightUnit" label="重量单位" rules={[{ required: true }]}>
          <Select options={opts(masterOptions.weightUnits)} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="volumeUnit" label="体积单位" rules={[{ required: true }]}>
          <Select options={opts(masterOptions.volumeUnits)} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="lengthUnit" label="长度单位" rules={[{ required: true }]}>
          <Select options={opts(masterOptions.lengthUnits)} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="unit" label="基本单位" rules={[{ required: true }]}>
          <Select options={opts(masterOptions.baseUnits)} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="baseWeight" label="重量(基)" rules={[{ required: true }]}>
          <InputNumber style={{ width: "100%" }} min={0} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="baseVolume" label="体积(基)" rules={[{ required: true }]}>
          <InputNumber style={{ width: "100%" }} min={0} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="packagingTypeCode" label="包装类型">
          <Select allowClear options={packagingTypes.map((p) => ({ value: p.code, label: p.nameCn ?? p.code }))} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="dimensions" label="尺寸(汇总)">
          <Input placeholder="默认无" />
        </Form.Item>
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
      <Col span={6}>
        <Form.Item name="maxStock" label="最大库存">
          <InputNumber style={{ width: "100%" }} min={0} />
        </Form.Item>
      </Col>
      <Col span={6}>
        <Form.Item name="maxStockUnit" label="最大库存单位">
          <Select options={opts(masterOptions.stockUnits)} />
        </Form.Item>
      </Col>
      <Col span={6}>
        <Form.Item name="minStock" label="最小库存">
          <InputNumber style={{ width: "100%" }} min={0} />
        </Form.Item>
      </Col>
      <Col span={6}>
        <Form.Item name="minStockUnit" label="最小库存单位">
          <Select options={opts(masterOptions.stockUnits)} />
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
          ]
        : []),
      { key: "control", label: "管控属性", children: controlSection },
      { key: "category", label: "物料分类", children: <MaterialCategorySection options={masterOptions} /> },
      { key: "inventory", label: "库存管控", children: <InventoryControlSection options={masterOptions} /> },
      { key: "warehouse", label: "仓储作业", children: <WarehouseOpsSection options={masterOptions} /> },
      { key: "packaging", label: "包装物流", children: <PackagingLogisticsSection options={masterOptions} /> },
      { key: "finance", label: "财务属性", children: <FinanceSection options={masterOptions} /> },
      { key: "units", label: "计量单位", children: <UnitsSection options={masterOptions} /> },
      { key: "packSpecs", label: "包装规格", children: <PackagingSpecsSection options={masterOptions} /> },
      { key: "batchAttrs", label: "批次属性", children: <BatchAttributesSection options={masterOptions} /> },
      { key: "barcodeRule", label: "条码规则", children: <BarcodeRuleSection options={masterOptions} /> },
      { key: "qcScheme", label: "质检方案", children: <QcSchemeSection options={masterOptions} /> },
    ],
    [isDangerousGoods, ghsPanels, masterOptions, msdsFileUrl, msdsFileName, materialSection, basicSection, controlSection],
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
                    disabled={!selectedId}
                    onClick={() => {
                      if (selectedSku) startEdit(selectedSku);
                    }}
                  />
                  <Popconfirm title="确认删除所选 SKU？" onConfirm={() => handleDelete()} disabled={!selectedId}>
                    <Button type="text" size="small" icon={<MinusOutlined />} title="删除" danger disabled={!selectedId} />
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
                    rowSelection={{
                      type: "radio",
                      selectedRowKeys: selectedId ? [selectedId] : [],
                      onChange: (keys) => setSelectedId((keys[0] as string) ?? null),
                    }}
                    onRow={(r) => ({
                      onClick: () => {
                        setSelectedId(r.id);
                        startEdit(r);
                      },
                      style: {
                        cursor: "pointer",
                        background: selectedId === r.id ? macaronColors.selectedRow : undefined,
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
                    <Form form={form} layout="vertical" requiredMark>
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
