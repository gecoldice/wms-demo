import { useEffect, useState } from "react";
import { Card, Form, Input, Select, Space, message } from "antd";
import { useSearchParams } from "react-router-dom";
import { ConfirmButton } from "../../components/ActionIconButtons";
import { masterApi, type Owner } from "../master/api";
import { inventoryApi } from "./api";

export default function InventoryFreezePage() {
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

  async function submit(action: "freeze" | "unfreeze") {
    const v = await form.validateFields();
    setLoading(true);
    try {
      const api = action === "freeze" ? inventoryApi.freeze : inventoryApi.unfreeze;
      const res = await api({
        ownerId: v.ownerId,
        inventoryId: v.inventoryId,
        remark: v.remark,
        idempotencyKey: v.idempotencyKey || `${action}-${Date.now()}`,
      });
      message.success(
        `${action === "freeze" ? "冻结" : "解冻"}成功，流水 ID: ${res.transactionId}`,
      );
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card title="库存冻结 / 解冻">
      <Form form={form} layout="vertical" style={{ maxWidth: 520 }}>
        <Form.Item name="ownerId" label="货主" rules={[{ required: true }]}>
          <Select
            options={owners.map((o) => ({
              value: o.id,
              label: `${o.code} ${o.name}`,
            }))}
          />
        </Form.Item>
        <Form.Item
          name="inventoryId"
          label="库存 ID"
          rules={[{ required: true }]}
        >
          <Input placeholder="从库存查询页复制" />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input.TextArea rows={2} />
        </Form.Item>
        <Form.Item name="idempotencyKey" label="幂等键（可选）">
          <Input />
        </Form.Item>
        <Space>
          <ConfirmButton
            title="冻结"
            loading={loading}
            onClick={() => submit("freeze")}
          />
          <ConfirmButton
            title="解冻"
            loading={loading}
            onClick={() => submit("unfreeze")}
          />
        </Space>
      </Form>
    </Card>
  );
}
