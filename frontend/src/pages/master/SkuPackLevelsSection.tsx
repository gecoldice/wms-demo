import { Col, Form, Input, InputNumber, Row, Typography } from "antd";
import type { FormInstance } from "antd";

const LEVEL_LABELS: Record<number, string> = {
  1: "EA（基本单位）",
  2: "BOX（箱）",
  3: "PALLET（托盘）",
};

export const DEFAULT_PACK_LEVELS = [
  { level: 1, unitCode: "EA", eaRatio: 1 },
  { level: 2, unitCode: "BOX", eaRatio: 24 },
  { level: 3, unitCode: "PALLET", eaRatio: 1200 },
];

interface Props {
  form?: FormInstance;
}

export function SkuPackLevelsSection(_props: Props) {
  return (
    <div className="sku-pack-levels">
      <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
        库存以 EA 为基准计量；BOX / PALLET 通过换算比（相对 EA）参与收货扫码、拣货与计费。条码用于 PDA 识别包装层级。
      </Typography.Paragraph>
      <Form.List name="packLevels" initialValue={DEFAULT_PACK_LEVELS}>
        {(fields) => (
          <>
            {fields.map((field) => {
              const levelNum = field.name + 1;
              const label = LEVEL_LABELS[levelNum] ?? `层级 ${levelNum}`;
              const isEa = levelNum === 1;
              return (
                <div key={field.key} className="sku-pack-level-block" style={{ marginBottom: 16 }}>
                  <Typography.Text strong>{label}</Typography.Text>
                  <Form.Item {...field} name={[field.name, "level"]} hidden initialValue={levelNum}>
                    <InputNumber />
                  </Form.Item>
                  <Row gutter={8} style={{ marginTop: 8 }}>
                    <Col span={4}>
                      <Form.Item
                        {...field}
                        name={[field.name, "unitCode"]}
                        label="单位代码"
                        rules={[{ required: true, message: "必填" }]}
                      >
                        <Input placeholder="EA" disabled={isEa} />
                      </Form.Item>
                    </Col>
                    <Col span={4}>
                      <Form.Item
                        {...field}
                        name={[field.name, "eaRatio"]}
                        label="换算（EA）"
                        rules={[{ required: true, message: "必填" }]}
                        tooltip="1 个该单位等于多少 EA"
                      >
                        <InputNumber min={1} style={{ width: "100%" }} disabled={isEa} />
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Form.Item {...field} name={[field.name, "barcode"]} label="条码">
                        <Input placeholder={isEa ? "单品条码" : "箱/托条码"} />
                      </Form.Item>
                    </Col>
                    <Col span={3}>
                      <Form.Item {...field} name={[field.name, "length"]} label="长">
                        <InputNumber min={0} style={{ width: "100%" }} />
                      </Form.Item>
                    </Col>
                    <Col span={3}>
                      <Form.Item {...field} name={[field.name, "width"]} label="宽">
                        <InputNumber min={0} style={{ width: "100%" }} />
                      </Form.Item>
                    </Col>
                    <Col span={3}>
                      <Form.Item {...field} name={[field.name, "height"]} label="高">
                        <InputNumber min={0} style={{ width: "100%" }} />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row gutter={8}>
                    <Col span={4}>
                      <Form.Item {...field} name={[field.name, "netWeight"]} label="净重">
                        <InputNumber min={0} style={{ width: "100%" }} />
                      </Form.Item>
                    </Col>
                    <Col span={4}>
                      <Form.Item {...field} name={[field.name, "grossWeight"]} label="毛重">
                        <InputNumber min={0} style={{ width: "100%" }} />
                      </Form.Item>
                    </Col>
                  </Row>
                </div>
              );
            })}
          </>
        )}
      </Form.List>
    </div>
  );
}

export default SkuPackLevelsSection;
