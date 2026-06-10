import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Card,
  Form,
  Input,
  InputNumber,
  Select,
  Table,
  message,
} from "antd";
import { ConfirmButton } from "../../components/ActionIconButtons";
import RelatedDataSelect, { ENTITY_SELECT } from "../../components/RelatedDataSelect";
import { masterApi, type CustomerProfile, type Owner } from "../master/api";
import { inventoryApi, type InventoryRow, type TitleTransferRecord } from "./api";

export default function TitleTransferPage() {
  const [form] = Form.useForm();
  const [owners, setOwners] = useState<Owner[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [records, setRecords] = useState<TitleTransferRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const fromOwnerId = Form.useWatch("fromOwnerId", form);

  const loadRecords = useCallback(async (ownerId?: string) => {
    try {
      const res = await inventoryApi.listTitleTransfers(ownerId);
      setRecords(res.data);
    } catch (e) {
      message.error(String(e));
    }
  }, []);

  useEffect(() => {
    Promise.all([masterApi.listOwners(), masterApi.listCustomers()])
      .then(([o, c]) => {
        setOwners(o.data);
        setCustomers(c.data);
        if (o.data[0]?.id) {
          form.setFieldValue("fromOwnerId", o.data[0].id);
          loadRecords(o.data[0].id);
        }
      })
      .catch((e) => message.error(String(e)));
  }, [form, loadRecords]);

  useEffect(() => {
    if (!fromOwnerId) {
      setInventory([]);
      return;
    }
    inventoryApi
      .query({ ownerId: fromOwnerId, page: 1, pageSize: 200 })
      .then((r) => setInventory(r.data))
      .catch((e) => message.error(String(e)));
    loadRecords(fromOwnerId);
  }, [fromOwnerId, loadRecords]);

  async function onSubmit() {
    const v = await form.validateFields();
    setLoading(true);
    try {
      await inventoryApi.transferTitle({
        inventoryId: v.inventoryId,
        fromOwnerId: v.fromOwnerId,
        toOwnerId: v.toOwnerId,
        customerId: v.customerId,
        qty: v.qty,
        remark: v.remark,
      });
      message.success("货权转移成功");
      form.setFieldsValue({ inventoryId: undefined, qty: undefined, remark: undefined });
      if (fromOwnerId) {
        const r = await inventoryApi.query({ ownerId: fromOwnerId, page: 1, pageSize: 200 });
        setInventory(r.data);
        loadRecords(fromOwnerId);
      }
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }

  const invOptions = inventory.map((r) => ({
    value: r.id,
    label: `${r.locationCode} | ${r.ownerMaterialNo} | 批:${r.batchNo ?? "-"} | 可用 ${r.usableQty ?? r.qty}`,
  }));

  return (
    <Card title="货权转移">
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="货主、客户与货权"
        description={
          <>
            <strong>货主</strong>：仓储委托方，库存归属维度；创建客户档案时系统自动同步对应货主。
            <strong>客户</strong>：业务往来档案，可关联出库/计费。
            <strong>货权转移</strong>：物理库存仍在原库位，仅将数量从 A 货主账册转至 B 货主（需 B 货主已维护同物料号 SKU）。
          </>
        }
      />
      <Form form={form} layout="vertical" style={{ maxWidth: 560, marginBottom: 24 }}>
        <Form.Item name="fromOwnerId" label="转出货主" rules={[{ required: true }]}>
          <RelatedDataSelect items={owners} config={ENTITY_SELECT.owner} />
        </Form.Item>
        <Form.Item name="inventoryId" label="库存记录" rules={[{ required: true }]}>
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="选择待转移库存"
            options={invOptions}
          />
        </Form.Item>
        <Form.Item name="toOwnerId" label="转入货主" rules={[{ required: true }]}>
          <RelatedDataSelect items={owners} config={ENTITY_SELECT.owner} />
        </Form.Item>
        <Form.Item name="customerId" label="关联客户（可选）">
          <RelatedDataSelect allowClear items={customers} config={ENTITY_SELECT.customer} />
        </Form.Item>
        <Form.Item name="qty" label="转移数量（EA）" rules={[{ required: true }]} extra="以 EA 为基准单位">
          <InputNumber min={0.000001} style={{ width: "100%" }} />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input.TextArea rows={2} />
        </Form.Item>
        <ConfirmButton title="提交货权转移" loading={loading} onClick={onSubmit} />
      </Form>

      <Table
        rowKey="id"
        dataSource={records}
        pagination={{ pageSize: 10 }}
        columns={[
          { title: "单号", dataIndex: "transferNo", width: 140 },
          {
            title: "转出",
            render: (_, r) => r.fromOwner?.name ?? r.fromOwnerId,
            width: 120,
          },
          {
            title: "转入",
            render: (_, r) => r.toOwner?.name ?? r.toOwnerId,
            width: 120,
          },
          { title: "数量", dataIndex: "qty", width: 80 },
          { title: "批号", dataIndex: "batchNo", width: 100, render: (v) => v ?? "-" },
          {
            title: "客户",
            render: (_, r) => r.customer?.name ?? "-",
            width: 120,
          },
          { title: "备注", dataIndex: "remark", ellipsis: true },
          {
            title: "时间",
            dataIndex: "createdAt",
            width: 160,
            render: (v: string) => (v ? new Date(v).toLocaleString() : "-"),
          },
        ]}
      />
    </Card>
  );
}
