import { Col, DatePicker, Form, Input, Tag, Typography } from "antd";
import type { FormInstance } from "antd";
import dayjs from "dayjs";
import type { Sku } from "../pages/master/api";

interface Props {
  form: FormInstance;
  field: { name: number; key: number };
  skus: Sku[];
  mode?: "inbound" | "outbound";
}

function computeExpiryDate(productionDate: dayjs.Dayjs, sku: Sku): dayjs.Dayjs | null {
  if (!sku.shelfLifeDays) return null;
  const unit = sku.expiryUnit ?? "天";
  if (unit === "月") return productionDate.add(sku.shelfLifeDays, "month");
  if (unit === "年") return productionDate.add(sku.shelfLifeDays, "year");
  return productionDate.add(sku.shelfLifeDays, "day");
}

function formatDimensions(sku: Sku): string {
  const { length, width, height, baseVolume, volumeUnit, lengthUnit } = sku;
  if (length != null && width != null && height != null) {
    const vol = baseVolume ?? length * width * height;
    const unit = lengthUnit ?? "cm";
    const volUnit = volumeUnit ?? "m³";
    return `${length}×${width}×${height}${unit}=${vol}${volUnit}`;
  }
  return sku.dimensions ?? "—";
}

function formatWeight(sku: Sku): string {
  const w = sku.grossWeight ?? sku.netWeight ?? sku.baseWeight;
  if (w == null) return "—";
  return `${w} ${sku.weightUnit ?? "kg"}`;
}

function formatTemperature(sku: Sku): string | null {
  if (!sku.temperatureManaged && sku.tempMin == null && sku.tempMax == null) return null;
  const unit = sku.tempUnit ?? "℃";
  if (sku.tempMin != null && sku.tempMax != null) {
    return `${sku.tempMin}~${sku.tempMax}${unit}`;
  }
  return sku.temperatureControlType ?? "温控";
}

/** 按 SKU 开关动态展示订单明细扩展字段 */
export function SkuOrderLineFields({ form, field, skus, mode = "inbound" }: Props) {
  const skuId = Form.useWatch(["lines", field.name, "skuId"], form) as string | undefined;
  const sku = skus.find((s) => s.id === skuId);

  if (!sku) return null;

  const onProductionDateChange = (value: dayjs.Dayjs | null) => {
    if (!value || !sku.expiryManaged) return;
    const expiry = computeExpiryDate(value, sku);
    if (expiry) {
      const lines = form.getFieldValue("lines");
      lines[field.name].expiryDate = expiry;
      form.setFieldsValue({ lines });
    }
  };

  const cols: React.ReactNode[] = [];

  cols.push(
    <Col span={6} key="nameCn">
      <Form.Item label="中文品名">
        <Typography.Text>{sku.nameCn}</Typography.Text>
      </Form.Item>
    </Col>,
    <Col span={4} key="qtyUnit">
      <Form.Item label="单位">
        <Typography.Text>{sku.unit}</Typography.Text>
      </Form.Item>
    </Col>,
    <Col span={4} key="weight">
      <Form.Item label="重量">
        <Typography.Text>{formatWeight(sku)}</Typography.Text>
      </Form.Item>
    </Col>,
    <Col span={6} key="dim">
      <Form.Item label="尺寸（长×宽×高=体积）">
        <Typography.Text ellipsis={{ tooltip: formatDimensions(sku) }}>
          {formatDimensions(sku)}
        </Typography.Text>
      </Form.Item>
    </Col>,
  );

  if (sku.batchManaged) {
    cols.push(
      <Col span={4} key="batch">
        <Form.Item
          {...field}
          name={[field.name, "batchNo"]}
          label="批号"
          rules={[{ required: true, message: "该 SKU 启用批次管理，批号必填" }]}
        >
          <Input placeholder="批号" />
        </Form.Item>
      </Col>,
    );
  }

  if (sku.expiryManaged && mode === "inbound") {
    cols.push(
      <Col span={4} key="prod">
        <Form.Item
          {...field}
          name={[field.name, "productionDate"]}
          label="生产日期"
          rules={[{ required: true, message: "该 SKU 启用效期管理，生产日期必填" }]}
        >
          <DatePicker style={{ width: "100%" }} onChange={onProductionDateChange} />
        </Form.Item>
      </Col>,
      <Col span={4} key="exp">
        <Form.Item {...field} name={[field.name, "expiryDate"]} label="失效日期">
          <DatePicker style={{ width: "100%" }} placeholder="可自动计算" />
        </Form.Item>
      </Col>,
    );
  }

  const temp = formatTemperature(sku);
  if (temp) {
    cols.push(
      <Col span={4} key="temp">
        <Form.Item label="温度">
          <Typography.Text>{temp}</Typography.Text>
        </Form.Item>
      </Col>,
    );
  }

  if (sku.serialManaged && mode === "inbound") {
    cols.push(
      <Col span={24} key="serial">
        <Form.Item
          {...field}
          name={[field.name, "serialNumbersText"]}
          label="序列号（PC 可选人工录入，一行一个）"
          extra="PDA 收货时须逐件扫描；PC 录入非必填"
        >
          <Input.TextArea rows={2} placeholder="SN001&#10;SN002（可选）" />
        </Form.Item>
      </Col>,
    );
  }

  if (sku.serialManaged && mode === "outbound") {
    cols.push(
      <Col span={24} key="serial-tag" style={{ marginBottom: 8 }}>
        <Tag color="blue">序列号管理：拣货时逐件扫描</Tag>
      </Col>,
    );
  }

  return <>{cols}</>;
}

export default SkuOrderLineFields;
