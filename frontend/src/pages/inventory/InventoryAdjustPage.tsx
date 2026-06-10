import { useEffect, useState } from "react";
import { Card, Form, Input, InputNumber, Select, message } from "antd";
import { useSearchParams } from "react-router-dom";
import { ConfirmButton } from "../../components/ActionIconButtons";
import RelatedDataSelect, { ENTITY_SELECT } from "../../components/RelatedDataSelect";
import { masterApi, type Owner } from "../master/api";
import { inventoryApi } from "./api";

const REASON_OPTIONS = [
  { value: "STOCKTAKE_GAIN", label: "盘盈" },
  { value: "STOCKTAKE_LOSS", label: "盘亏" },
  { value: "STATUS_CHANGE", label: "状态变更" },
  { value: "LOCATION_FIX", label: "库位纠错" },
  { value: "OTHER", label: "其他" },
];

export default function InventoryAdjustPage() {
  const [form] = Form.useForm();
  const [owners, setOwners] = useState<Owner[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchParams] = useSearchParams();

  useEffect(() => {
    masterApi
      .listOwners()
      .then((r) => {
        setOwners(r.data);
        const ownerId = searchParams.get("ownerId");
        const inventoryId = searchParams.get("inventoryId");
        if (ownerId) form.setFieldValue("ownerId", ownerId);
        if (inventoryId) form.setFieldValue("inventoryId", inventoryId);
      })
      .catch((e) => message.error(String(e)));
  }, [form, searchParams]);

  async function onSubmit() {
    const v = await form.validateFields();
    setLoading(true);
    try {
      const res = await inventoryApi.adjust({
        ownerId: v.ownerId,
        inventoryId: v.inventoryId,
        qtyDelta: v.qtyDelta,
        reasonCode: v.reasonCode,
        remark: v.remark,
        idempotencyKey: v.idempotencyKey || `adj-${Date.now()}`,
      });
      message.success(`调整成功，流水 ID: ${res.transactionId}`);
      form.setFieldsValue({ qtyDelta: undefined, remark: undefined });
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card title="库存调整">
      <Form form={form} layout="vertical" style={{ maxWidth: 520 }}>
        <Form.Item
          name="ownerId"
          label="货主"
          rules={[{ required: true }]}
        >
          <RelatedDataSelect items={owners} config={ENTITY_SELECT.owner} />
        </Form.Item>
        <Form.Item
          name="inventoryId"
          label="库存 ID"
          rules={[{ required: true }]}
        >
          <Input placeholder="从库存查询页带入或粘贴 UUID" />
        </Form.Item>
        <Form.Item
          name="qtyDelta"
          label="调整数量（正=盘盈，负=盘亏）"
          rules={[{ required: true }]}
          extra="系统禁止负库存；扣减走乐观锁"
        >
          <InputNumber style={{ width: "100%" }} step={1} />
        </Form.Item>
        <Form.Item
          name="reasonCode"
          label="原因码"
          rules={[{ required: true }]}
        >
          <Select options={REASON_OPTIONS} />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input.TextArea rows={3} />
        </Form.Item>
        <Form.Item name="idempotencyKey" label="幂等键（可选）">
          <Input />
        </Form.Item>
        <ConfirmButton title="提交调整" loading={loading} onClick={onSubmit} />
      </Form>
    </Card>
  );
}
