import { Col, Form, InputNumber, Row, Select, Space } from "antd";
import type { FormInstance } from "antd";
import { SkuRequiredItem } from "./sku-form-utils";
import type { UnitSelectOption } from "./useUnitConfigOptions";
import { unitSelectOptions } from "./useUnitConfigOptions";

/** 数字 + 单位 组合输入 */
export function ValueWithUnitField({
  valueName,
  unitName,
  unitOptions,
  label,
  min = 0,
  required,
  colSpan,
}: {
  valueName: string | (string | number)[];
  unitName: string | (string | number)[];
  unitOptions: UnitSelectOption[];
  label: string;
  min?: number;
  required?: boolean;
  colSpan?: number;
}) {
  const Item = required ? SkuRequiredItem : Form.Item;
  const inner = (
    <Item label={label} style={{ marginBottom: 0 }} rules={required ? undefined : []}>
      <Space.Compact style={{ width: "100%" }}>
        <Form.Item
          name={valueName}
          noStyle
          rules={required ? [{ required: true, message: "请输入" }] : undefined}
        >
          <InputNumber style={{ width: "55%" }} min={min} placeholder="数值" />
        </Form.Item>
        <Form.Item
          name={unitName}
          noStyle
          rules={required ? [{ required: true, message: "请选择单位" }] : undefined}
        >
          <Select
            style={{ width: "45%" }}
            allowClear
            showSearch
            optionFilterProp="label"
            options={unitSelectOptions(unitOptions)}
            placeholder="单位"
          />
        </Form.Item>
      </Space.Compact>
    </Item>
  );

  if (colSpan) {
    return <Col span={colSpan}>{inner}</Col>;
  }
  return inner;
}

/** 数值输入 + 只读单位后缀（单位来自基础信息配置） */
export function ValueWithFixedUnitField({
  valueName,
  unit,
  label,
  min = 0,
  colSpan = 8,
}: {
  valueName: string | (string | number)[];
  unit?: string;
  label: string;
  min?: number;
  colSpan?: number;
}) {
  return (
    <Col span={colSpan}>
      <Form.Item name={valueName} label={label} style={{ marginBottom: 0 }}>
        <InputNumber
          style={{ width: "100%" }}
          min={min}
          placeholder="数值"
          addonAfter={unit || "—"}
        />
      </Form.Item>
    </Col>
  );
}

/** 商品分类三段式选择 */
export function CategoryTripleField({
  categoryOptions,
  form,
}: {
  categoryOptions: {
    level1: string[];
    level2: string[];
    level3: string[];
    level2ByL1: Record<string, string[]>;
    level3ByL1L2: Record<string, string[]>;
  };
  form: FormInstance;
}) {
  const l1 = Form.useWatch("categoryLevel1", form);
  const l2 = Form.useWatch("categoryLevel2", form);

  const l2Opts = l1 ? (categoryOptions.level2ByL1[l1] ?? categoryOptions.level2) : categoryOptions.level2;
  const l3Opts = l1 && l2
    ? (categoryOptions.level3ByL1L2[`${l1}|${l2}`] ?? categoryOptions.level3)
    : categoryOptions.level3;

  const toOpts = (items: string[]) => items.map((v) => ({ value: v, label: v }));

  return (
    <Row gutter={12}>
      <Col span={8}>
        <SkuRequiredItem
          name="categoryLevel1"
          label="商品分类（一级）"
          rules={[
            {
              validator: (_, val) => {
                const v = Array.isArray(val) ? val[0] : val;
                return v ? Promise.resolve() : Promise.reject(new Error("请选择一级分类"));
              },
            },
          ]}
        >
          <Select
            allowClear
            showSearch
            mode="tags"
            maxCount={1}
            options={toOpts(categoryOptions.level1)}
            placeholder="一级"
            onChange={() => {
              form.setFieldsValue({ categoryLevel2: undefined, categoryLevel3: undefined });
            }}
          />
        </SkuRequiredItem>
      </Col>
      <Col span={8}>
        <SkuRequiredItem
          name="categoryLevel2"
          label="二级"
          rules={[
            {
              validator: (_, val) => {
                const v = Array.isArray(val) ? val[0] : val;
                return v ? Promise.resolve() : Promise.reject(new Error("请选择二级分类"));
              },
            },
          ]}
        >
          <Select
            allowClear
            showSearch
            mode="tags"
            maxCount={1}
            options={toOpts(l2Opts)}
            placeholder="二级"
            onChange={() => form.setFieldValue("categoryLevel3", undefined)}
          />
        </SkuRequiredItem>
      </Col>
      <Col span={8}>
        <Form.Item name="categoryLevel3" label="三级">
          <Select
            allowClear
            showSearch
            mode="tags"
            maxCount={1}
            options={toOpts(l3Opts)}
            placeholder="三级（可选）"
          />
        </Form.Item>
      </Col>
    </Row>
  );
}

/** 包装换算行：每级统一一排 */
export function PackagingConversionRow({
  title,
  ratioName,
  fromUnitName,
  toQtyName,
  toUnitName,
  unitOptions,
}: {
  title: string;
  ratioName: (string | number)[];
  fromUnitName: (string | number)[];
  toQtyName: (string | number)[];
  toUnitName: (string | number)[];
  unitOptions: UnitSelectOption[];
}) {
  return (
    <div className="sku-pack-conversion-row">
      <div className="sku-pack-conversion-title">{title}</div>
      <Space wrap align="center" size={8}>
        <Form.Item name={ratioName} noStyle initialValue={1}>
          <InputNumber min={1} className="sku-pack-num" />
        </Form.Item>
        <Form.Item name={fromUnitName} noStyle>
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            className="sku-pack-unit-select"
            options={unitSelectOptions(unitOptions)}
            placeholder="单位"
          />
        </Form.Item>
        <span className="sku-pack-eq">=</span>
        <Form.Item name={toQtyName} noStyle initialValue={1}>
          <InputNumber min={1} className="sku-pack-num" />
        </Form.Item>
        <Form.Item name={toUnitName} noStyle>
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            className="sku-pack-unit-select"
            options={unitSelectOptions(unitOptions)}
            placeholder="单位"
          />
        </Form.Item>
      </Space>
    </div>
  );
}
