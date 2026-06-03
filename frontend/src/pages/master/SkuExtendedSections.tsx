import { Button, Col, Form, Input, InputNumber, Row, Select, Switch, Table } from "antd";
import type { FormInstance } from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import type { SkuMasterOptions } from "./sku-master-config";
import { numOpts, opts } from "./sku-master-config";

interface Props {
  form: FormInstance;
  options: SkuMasterOptions;
}

function ListTable({
  name,
  columns,
}: {
  name: string | (string | number)[];
  columns: { title: string; dataIndex: string; width?: number; render?: () => React.ReactNode }[];
}) {
  return (
    <Form.List name={name}>
      {(fields, { add, remove }) => (
        <>
          <Table
            size="small"
            pagination={false}
            scroll={{ x: true }}
            dataSource={fields.map((f) => ({ ...f, key: f.key }))}
            columns={[
              ...columns.map((col) => ({
                title: col.title,
                width: col.width,
                render: (_: unknown, record: { name: number }) => (
                  <Form.Item name={[record.name, col.dataIndex]} noStyle>
                    {col.render ? col.render() : <Input size="small" />}
                  </Form.Item>
                ),
              })),
              {
                title: "操作",
                width: 56,
                render: (_: unknown, record: { name: number }) => (
                  <Button type="link" danger size="small" icon={<DeleteOutlined />} onClick={() => remove(record.name)} />
                ),
              },
            ]}
          />
          <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />} title="新增一行" aria-label="新增一行" style={{ marginTop: 8 }} />
        </>
      )}
    </Form.List>
  );
}

export function InventoryControlSection({ options }: { options: SkuMasterOptions }) {
  return (
    <Row gutter={16}>
      <Col span={8}>
        <Form.Item name="serialManaged" label="是否序列号管理" valuePropName="checked">
          <Switch checkedChildren="Y" unCheckedChildren="N" />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="warningDays" label="效期预警天数" tooltip="距到期日前多少天触发预警">
          <InputNumber style={{ width: "100%" }} min={0} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="safetyStock" label="安全库存">
          <InputNumber style={{ width: "100%" }} min={0} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="safetyStockUnit" label="安全库存单位">
          <Select allowClear options={opts(options.stockUnits)} />
        </Form.Item>
      </Col>
    </Row>
  );
}

export function WarehouseOpsSection({ options }: { options: SkuMasterOptions }) {
  return (
    <Row gutter={16}>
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
      <Col span={8}>
        <Form.Item name="humidityMin" label="湿度下限(%)">
          <InputNumber style={{ width: "100%" }} min={0} max={100} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="humidityMax" label="湿度上限(%)">
          <InputNumber style={{ width: "100%" }} min={0} max={100} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="isFragile" label="是否易碎品" valuePropName="checked">
          <Switch checkedChildren="Y" unCheckedChildren="N" />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="isValuable" label="是否贵重品" valuePropName="checked">
          <Switch checkedChildren="Y" unCheckedChildren="N" />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="isColdChain" label="是否冷链品" valuePropName="checked">
          <Switch checkedChildren="Y" unCheckedChildren="N" />
        </Form.Item>
      </Col>
      <Col span={24}>
        <Form.Item name="stackingRequirement" label="堆叠要求">
          <Select allowClear mode="tags" options={opts(options.stackingStandards)} placeholder="可选择或输入" />
        </Form.Item>
      </Col>
    </Row>
  );
}

export function PackagingLogisticsSection({ options }: { options: SkuMasterOptions }) {
  return (
    <Row gutter={16}>
      <Col span={8}>
        <Form.Item name="length" label="长">
          <InputNumber style={{ width: "100%" }} min={0} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="width" label="宽">
          <InputNumber style={{ width: "100%" }} min={0} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="height" label="高">
          <InputNumber style={{ width: "100%" }} min={0} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="netWeight" label="净重">
          <InputNumber style={{ width: "100%" }} min={0} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="grossWeight" label="毛重">
          <InputNumber style={{ width: "100%" }} min={0} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="packagingSpec" label="包装规格">
          <Input placeholder="如 1内盒=6个" />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="cartonSpec" label="箱规">
          <Input placeholder="如 1外箱=24个" />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="palletStandard" label="托盘码放标准">
          <Select allowClear mode="tags" options={opts(options.stackingStandards)} placeholder="如 1托盘=80箱" />
        </Form.Item>
      </Col>
    </Row>
  );
}

export function FinanceSection({ options }: { options: SkuMasterOptions }) {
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

export function MaterialCategorySection({ options }: { options: SkuMasterOptions }) {
  return (
    <Row gutter={16}>
      <Col span={8}>
        <Form.Item name="categoryLevel1" label="一级分类">
          <Select allowClear showSearch mode="tags" maxCount={1} options={opts(options.materialCategoryLevel1)} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="categoryLevel2" label="二级分类">
          <Select allowClear showSearch mode="tags" maxCount={1} options={opts(options.materialCategoryLevel2)} />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="categoryLevel3" label="三级分类">
          <Select allowClear showSearch mode="tags" maxCount={1} options={opts(options.materialCategoryLevel3)} />
        </Form.Item>
      </Col>
    </Row>
  );
}

export function UnitsSection({ options }: { options: SkuMasterOptions }) {
  return (
    <ListTable
      name={["extendedAttributes", "auxiliaryUnits"]}
      columns={[
        { title: "单位编码", dataIndex: "unitCode", width: 100 },
        { title: "单位名称", dataIndex: "unitName", width: 100 },
        {
          title: "单位类型",
          dataIndex: "unitType",
          width: 120,
          render: () => <Select size="small" allowClear options={opts(options.unitTypes)} />,
        },
        { title: "换算率(对主单位)", dataIndex: "conversionRate", width: 140, render: () => <InputNumber size="small" min={0} style={{ width: "100%" }} /> },
        { title: "状态", dataIndex: "status", width: 80 },
      ]}
    />
  );
}

export function PackagingSpecsSection({ options }: { options: SkuMasterOptions }) {
  return (
    <ListTable
      name={["extendedAttributes", "packagingSpecs"]}
      columns={[
        { title: "规格编码", dataIndex: "specCode", width: 90 },
        { title: "规格名称", dataIndex: "specName", width: 100 },
        {
          title: "包装类型",
          dataIndex: "packagingType",
          width: 90,
          render: () => <Select size="small" allowClear options={opts(options.packagingTypes)} />,
        },
        { title: "层级", dataIndex: "level", width: 70, render: () => <InputNumber size="small" min={1} style={{ width: "100%" }} /> },
        { title: "包装量", dataIndex: "packQty", width: 80, render: () => <InputNumber size="small" min={0} style={{ width: "100%" }} /> },
        {
          title: "包装材料",
          dataIndex: "material",
          width: 90,
          render: () => <Select size="small" allowClear options={opts(options.packagingMaterials)} />,
        },
        {
          title: "码放标准",
          dataIndex: "stackingStd",
          width: 100,
          render: () => <Select size="small" allowClear options={opts(options.stackingStandards)} />,
        },
      ]}
    />
  );
}

export function BatchAttributesSection({ options }: { options: SkuMasterOptions }) {
  return (
    <ListTable
      name={["extendedAttributes", "batchAttributes"]}
      columns={[
        { title: "属性编码", dataIndex: "attrCode", width: 90 },
        {
          title: "属性名称",
          dataIndex: "attrName",
          width: 110,
          render: () => <Select size="small" allowClear showSearch options={opts(options.batchAttributeTypes)} />,
        },
        {
          title: "属性类型",
          dataIndex: "attrType",
          width: 100,
          render: () => <Select size="small" allowClear options={opts(options.batchAttributeTypes)} />,
        },
        { title: "管控规则", dataIndex: "controlRule", width: 120 },
        { title: "必填", dataIndex: "required", width: 70, render: () => <Form.Item valuePropName="checked" noStyle><Switch size="small" /></Form.Item> },
        { title: "唯一", dataIndex: "unique", width: 70, render: () => <Form.Item valuePropName="checked" noStyle><Switch size="small" /></Form.Item> },
      ]}
    />
  );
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

export default function SkuExtendedSections({ form: _form, options }: Props) {
  return null;
}
