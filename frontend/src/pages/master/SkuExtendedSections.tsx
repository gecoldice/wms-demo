import { useEffect } from "react";
import { Col, Form, Input, InputNumber, Row, Select, Switch } from "antd";
import type { FormInstance } from "antd";
import type { SkuMasterOptions } from "./sku-master-config";
import { numOpts, opts } from "./sku-master-config";
import {
  CategoryTripleField,
  ValueWithFixedUnitField,
  ValueWithUnitField,
} from "./SkuFormFields";
import { SkuPackLevelsSection } from "./SkuPackLevelsSection";
import { isBarrelPackaging } from "./sku-form-utils";
import type { ProductCategoryOptions } from "./product-category-options";
import type { SkuUnitConfigOptions } from "./useUnitConfigOptions";
import { flattenUnitOptions, unitDisplaySymbol } from "./useUnitConfigOptions";
import {
  loadTemperatureStorageOptions,
  matchStorageTypeFromRange,
} from "./status-temperature";

export const STORAGE_TYPE_OPTIONS = ["常温", "恒温", "冷藏", "冷冻", "温控"];

interface SectionProps {
  options: SkuMasterOptions;
  form?: FormInstance;
  categoryOptions?: ProductCategoryOptions;
  unitConfig?: SkuUnitConfigOptions;
  packagingTypes?: Array<{ code: string; nameCn?: string; nameEn?: string; name?: string }>;
}

export function InventoryControlSection({ form, unitConfig, options }: SectionProps) {
  const expiryManaged = Form.useWatch("expiryManaged", form);
  const temperatureManaged = Form.useWatch("temperatureManaged", form);
  const tempMin = Form.useWatch("tempMin", form);
  const tempMax = Form.useWatch("tempMax", form);
  const stockManaged = Form.useWatch(["extendedAttributes", "stockManaged"], form);

  const expiryUnitOptions = (options.expiryUnits ?? ["天", "月", "年"]).map((u) => ({
    value: u,
    label: u,
    nameCn: u,
    symbol: u,
  }));
  const tempUnits = unitConfig?.tempUnits ?? [];
  const stockUnits = unitConfig?.stockUnits ?? [];

  function onTemperatureChange() {
    if (!form) return;
    const managed = form.getFieldValue("temperatureManaged");
    if (!managed) {
      form.setFieldsValue({ storageType: "常温", tempMin: undefined, tempMax: undefined });
      return;
    }
    const tempMin = form.getFieldValue("tempMin") as number | undefined;
    const tempMax = form.getFieldValue("tempMax") as number | undefined;
    const st =
      matchStorageTypeFromRange(tempMin, tempMax) ??
      form.getFieldValue("storageType") ??
      "常温";
    form.setFieldsValue({ storageType: st, temperatureControlType: st });
  }

  const storageOptions = loadTemperatureStorageOptions();

  useEffect(() => {
    if (!form || !temperatureManaged) return;
    if (tempMin == null && tempMax == null) return;
    const st = matchStorageTypeFromRange(tempMin as number | undefined, tempMax as number | undefined);
    if (st) {
      form.setFieldsValue({ storageType: st, temperatureControlType: st });
    }
  }, [form, temperatureManaged, tempMin, tempMax]);

  return (
    <div className="sku-inventory-control">
      <Row gutter={[12, 8]} className="sku-inventory-switches">
        <Col xs={12} sm={8} md={6} lg={4}>
          <Form.Item name="expiryManaged" label="是否有效期管理" valuePropName="checked" initialValue={false} className="sku-switch-item">
            <Switch checkedChildren="Y" unCheckedChildren="N" />
          </Form.Item>
        </Col>
        <Col xs={12} sm={8} md={6} lg={4}>
          <Form.Item name="temperatureManaged" label="是否温度管理" valuePropName="checked" initialValue={false} className="sku-switch-item">
            <Switch checkedChildren="Y" unCheckedChildren="N" onChange={onTemperatureChange} />
          </Form.Item>
        </Col>
        <Col xs={12} sm={8} md={6} lg={4}>
          <Form.Item name={["extendedAttributes", "stockManaged"]} label="是否库存管理" valuePropName="checked" initialValue={false} className="sku-switch-item">
            <Switch checkedChildren="Y" unCheckedChildren="N" />
          </Form.Item>
        </Col>
        <Col xs={12} sm={8} md={6} lg={4}>
          <Form.Item name="isValuable" label="是否贵重品" valuePropName="checked" initialValue={false} className="sku-switch-item">
            <Switch checkedChildren="Y" unCheckedChildren="N" />
          </Form.Item>
        </Col>
        <Col xs={12} sm={8} md={6} lg={4}>
          <Form.Item name="isFragile" label="是否易碎品" valuePropName="checked" initialValue={false} className="sku-switch-item">
            <Switch checkedChildren="Y" unCheckedChildren="N" />
          </Form.Item>
        </Col>
      </Row>

      {expiryManaged && (
        <Row gutter={12} className="sku-inventory-expand">
          <ValueWithUnitField colSpan={8} label="有效期天数" valueName="shelfLifeDays" unitName="expiryUnit" unitOptions={expiryUnitOptions} />
          <ValueWithUnitField colSpan={8} label="有效期预警天数" valueName="warningDays" unitName={["extendedAttributes", "warningDaysUnit"]} unitOptions={expiryUnitOptions} />
        </Row>
      )}

      {temperatureManaged && (
        <Row gutter={12} className="sku-inventory-expand">
          <ValueWithUnitField colSpan={6} label="温度下限" valueName="tempMin" unitName="tempUnit" unitOptions={tempUnits} />
          <ValueWithUnitField colSpan={6} label="温度上限" valueName="tempMax" unitName="tempUnit" unitOptions={tempUnits} />
          <Col span={6}>
            <Form.Item name="storageType" label="温藏类型" className="sku-switch-item" tooltip="根据温度区间自动匹配状态分类配置，可手动调整">
              <Select allowClear showSearch options={storageOptions} />
            </Form.Item>
          </Col>
        </Row>
      )}

      {stockManaged && (
        <Row gutter={12} className="sku-inventory-expand">
          <ValueWithUnitField colSpan={8} label="安全库存(Min)" valueName="safetyStock" unitName="safetyStockUnit" unitOptions={stockUnits} />
          <ValueWithUnitField colSpan={8} label="最大库存" valueName="maxStock" unitName="maxStockUnit" unitOptions={stockUnits} />
        </Row>
      )}
    </div>
  );
}

export function OpsControlSection({ options, form }: SectionProps) {
  const stackingManaged = Form.useWatch(["extendedAttributes", "stackingManaged"], form);

  return (
    <Row gutter={16}>
      <Col span={8}>
        <Form.Item name="serialManaged" label="是否序列号管理" valuePropName="checked" initialValue={false}>
          <Switch checkedChildren="Y" unCheckedChildren="N" />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="batchManaged" label="是否批次管理" valuePropName="checked" initialValue={false}>
          <Switch checkedChildren="Y" unCheckedChildren="N" />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="fifoManaged" label="是否先进先出" valuePropName="checked" initialValue={false}>
          <Switch checkedChildren="Y" unCheckedChildren="N" />
        </Form.Item>
      </Col>

      <Col span={8}>
        <Form.Item name={["extendedAttributes", "stackingManaged"]} label="是否堆叠" valuePropName="checked" initialValue={false}>
          <Switch checkedChildren="Y" unCheckedChildren="N" />
        </Form.Item>
      </Col>
      {stackingManaged && (
        <>
          <Col span={8}>
            <Form.Item name={["extendedAttributes", "stackingLayers"]} label="堆叠层数">
              <InputNumber style={{ width: "100%" }} min={1} addonAfter="层" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["extendedAttributes", "stackingRemark"]} label="堆叠备注">
              <Input placeholder="备注" />
            </Form.Item>
          </Col>
        </>
      )}

      <Col span={8}>
        <Form.Item name="pickPriority" label="拣货优先级" tooltip="数值越小优先级越高">
          <Select allowClear options={numOpts(options.priorityLevels)} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="putawayPriority" label="上架优先级">
          <Select allowClear options={numOpts(options.priorityLevels)} />
        </Form.Item>
      </Col>
      <Col span={24}>
        <Form.Item name="forbiddenZones" label="禁放库区/库位">
          <Input.TextArea rows={2} placeholder="多个库区/库位编码，逗号分隔" />
        </Form.Item>
      </Col>
    </Row>
  );
}

export function PackagingSpecsFormSection({ form, unitConfig, packagingTypes }: SectionProps) {
  const lengthUnit = Form.useWatch("lengthUnit", form);
  const widthUnit = Form.useWatch("widthUnit", form);
  const heightUnit = Form.useWatch("heightUnit", form);
  const weightUnit = Form.useWatch("weightUnit", form);
  const packagingTypeCode = Form.useWatch("packagingTypeCode", form);
  const showDiameter = isBarrelPackaging(
    typeof packagingTypeCode === "string" ? packagingTypeCode : undefined,
    packagingTypes,
  );
  const allUnits = unitConfig ? flattenUnitOptions(unitConfig) : [];
  const lengthSymbol = unitDisplaySymbol(allUnits, lengthUnit as string);
  const widthSymbol = unitDisplaySymbol(allUnits, widthUnit as string);
  const heightSymbol = unitDisplaySymbol(allUnits, heightUnit as string);
  const weightSymbol = unitDisplaySymbol(allUnits, weightUnit as string);

  return (
    <Row gutter={12}>
      <ValueWithFixedUnitField valueName="length" label="长" unit={lengthSymbol} />
      <ValueWithFixedUnitField valueName="width" label="宽" unit={widthSymbol} />
      <ValueWithFixedUnitField valueName="height" label="高" unit={heightSymbol} />
      {showDiameter && (
        <ValueWithFixedUnitField
          valueName={["extendedAttributes", "diameter"]}
          label="直径"
          unit={lengthSymbol}
        />
      )}
      <ValueWithFixedUnitField valueName="netWeight" label="净重" unit={weightSymbol} />
      <ValueWithFixedUnitField valueName="grossWeight" label="毛重" unit={weightSymbol} />
      <Col span={24}>
        <SkuPackLevelsSection form={form} />
      </Col>
    </Row>
  );
}

export function BillingSection({ options }: { options: SkuMasterOptions }) {
  return (
    <Row gutter={16}>
      <Col span={8}>
        <Form.Item name="costPrice" label="成本价">
          <InputNumber style={{ width: "100%" }} min={0} precision={2} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="salePrice" label="销售价">
          <InputNumber style={{ width: "100%" }} min={0} precision={2} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="taxRate" label="税率(%)">
          <InputNumber style={{ width: "100%" }} min={0} max={100} precision={2} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="costMethod" label="成本核算方法">
          <Select allowClear options={opts(options.costAccountingMethods)} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="companyEntity" label="所属公司主体">
          <Select allowClear showSearch options={opts(options.companyEntities)} />
        </Form.Item>
      </Col>
      <Col span={24}>
        <Form.Item name="remark" label="备注">
          <Input.TextArea rows={2} />
        </Form.Item>
      </Col>
    </Row>
  );
}

export function CategoryTripleFieldSection({ form, categoryOptions }: { form: FormInstance; categoryOptions: ProductCategoryOptions }) {
  return <CategoryTripleField form={form} categoryOptions={categoryOptions} />;
}

export function BarcodeRuleSection({ options }: { options: SkuMasterOptions }) {
  return (
    <Row gutter={16}>
      <Col span={8}><Form.Item name={["extendedAttributes", "barcodeRule", "ruleCode"]} label="规则编码"><Input /></Form.Item></Col>
      <Col span={8}><Form.Item name={["extendedAttributes", "barcodeRule", "ruleName"]} label="规则名称"><Input /></Form.Item></Col>
      <Col span={8}>
        <Form.Item name={["extendedAttributes", "barcodeRule", "barcodeType"]} label="条码类型">
          <Select allowClear options={opts(options.barcodeTypes)} />
        </Form.Item>
      </Col>
      <Col span={12}><Form.Item name={["extendedAttributes", "barcodeRule", "encodingRule"]} label="编码规则"><Input placeholder="固定前缀+日期+流水号" /></Form.Item></Col>
      <Col span={6}>
        <Form.Item name={["extendedAttributes", "barcodeRule", "symbology"]} label="码制">
          <Select allowClear options={opts(options.symbologies)} />
        </Form.Item>
      </Col>
      <Col span={6}><Form.Item name={["extendedAttributes", "barcodeRule", "length"]} label="条码长度"><InputNumber style={{ width: "100%" }} min={0} /></Form.Item></Col>
      <Col span={6}><Form.Item name={["extendedAttributes", "barcodeRule", "prefix"]} label="前缀"><Input /></Form.Item></Col>
      <Col span={6}><Form.Item name={["extendedAttributes", "barcodeRule", "suffix"]} label="后缀"><Input /></Form.Item></Col>
      <Col span={6}><Form.Item name={["extendedAttributes", "barcodeRule", "serialDigits"]} label="流水号位数"><InputNumber style={{ width: "100%" }} min={0} /></Form.Item></Col>
      <Col span={6}>
        <Form.Item name={["extendedAttributes", "barcodeRule", "generationMode"]} label="生成方式">
          <Select allowClear options={opts(options.barcodeGenerationModes)} />
        </Form.Item>
      </Col>
      <Col span={6}><Form.Item name={["extendedAttributes", "barcodeRule", "printTemplate"]} label="打印模板"><Input /></Form.Item></Col>
    </Row>
  );
}

export function QcSchemeSection({ options }: { options: SkuMasterOptions }) {
  return (
    <Row gutter={16}>
      <Col span={8}><Form.Item name={["extendedAttributes", "qcScheme", "schemeCode"]} label="方案编码"><Input /></Form.Item></Col>
      <Col span={8}><Form.Item name={["extendedAttributes", "qcScheme", "schemeName"]} label="方案名称"><Input /></Form.Item></Col>
      <Col span={8}>
        <Form.Item name={["extendedAttributes", "qcScheme", "qcType"]} label="质检类型">
          <Select allowClear options={opts(options.qcTypes)} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name={["extendedAttributes", "qcScheme", "inspectionStandard"]} label="检验标准">
          <Select allowClear options={opts(options.inspectionStandards)} />
        </Form.Item>
      </Col>
      <Col span={8}><Form.Item name={["extendedAttributes", "qcScheme", "samplingRate"]} label="抽检比例(%)"><InputNumber style={{ width: "100%" }} min={0} max={100} /></Form.Item></Col>
      <Col span={8}>
        <Form.Item name={["extendedAttributes", "qcScheme", "samplingMethod"]} label="抽样方法">
          <Select allowClear options={opts(options.samplingMethods)} />
        </Form.Item>
      </Col>
      <Col span={24}>
        <Form.Item name={["extendedAttributes", "qcScheme", "inspectionItems"]} label="检验项">
          <Select mode="tags" options={opts(options.inspectionItems)} placeholder="可多选或输入自定义检验项" />
        </Form.Item>
      </Col>
      <Col span={12}><Form.Item name={["extendedAttributes", "qcScheme", "acceptRule"]} label="合格判定标准"><Input.TextArea rows={2} /></Form.Item></Col>
      <Col span={12}><Form.Item name={["extendedAttributes", "qcScheme", "rejectRule"]} label="不合格判定标准"><Input.TextArea rows={2} /></Form.Item></Col>
      <Col span={8}>
        <Form.Item name={["extendedAttributes", "qcScheme", "failProcess"]} label="不合格处理">
          <Select allowClear options={opts(options.qcFailProcesses)} />
        </Form.Item>
      </Col>
    </Row>
  );
}

/** @deprecated 保留兼容导出 */
export const WarehouseOpsSection = OpsControlSection;
export const FinanceSection = BillingSection;
export const PackagingLogisticsSection = PackagingSpecsFormSection;
export const PackagingSpecsSection = PackagingSpecsFormSection;

export default function SkuExtendedSections({ form: _form, options }: { form: FormInstance; options: SkuMasterOptions }) {
  return null;
}
