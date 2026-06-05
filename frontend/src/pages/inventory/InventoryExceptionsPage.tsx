import { useCallback, useEffect, useState } from "react";
import {
  Card,
  Form,
  Select,
  Space,
  Table,
  Tag,
  message,
} from "antd";
import { QueryButton } from "../../components/ActionIconButtons";
import { masterApi, type Owner } from "../master/api";
import { inventoryApi, type WmsExceptionRow } from "./api";

const HANDLE_STATUS = [
  { value: "OPEN", label: "待处理", color: "orange" },
  { value: "RESOLVED", label: "已处理", color: "green" },
];

export default function InventoryExceptionsPage() {
  const [form] = Form.useForm();
  const [owners, setOwners] = useState<Owner[]>([]);
  const [rows, setRows] = useState<WmsExceptionRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    masterApi
      .listOwners()
      .then((r) => {
        setOwners(r.data);
        if (r.data[0]) form.setFieldValue("ownerId", r.data[0].id);
      })
      .catch((e) => message.error(String(e)));
  }, [form]);

  const search = useCallback(async () => {
    const v = form.getFieldsValue();
    setLoading(true);
    try {
      const res = await inventoryApi.exceptions({
        ownerId: v.ownerId,
        handleStatus: v.handleStatus,
        exceptionType: v.exceptionType,
      });
      setRows(res.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [form]);

  return (
    <Card title="库存异常（拦截记录）">
      <Form form={form} layout="inline" size="small" style={{ marginBottom: 16 }}>
        <Form.Item name="ownerId" label="货主">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ width: 220 }}
            options={owners.map((o) => ({
              value: o.id,
              label: `${o.code} ${o.name}`,
            }))}
          />
        </Form.Item>
        <Form.Item name="handleStatus" label="处理状态">
          <Select
            allowClear
            style={{ width: 120 }}
            options={HANDLE_STATUS.map((s) => ({
              value: s.value,
              label: s.label,
            }))}
          />
        </Form.Item>
        <Form.Item name="exceptionType" label="异常类型">
          <Select
            allowClear
            style={{ width: 180 }}
            options={[
              "DUPLICATE_SN",
              "STOCK_SHORTAGE",
              "ZONE_STATUS_MISMATCH",
              "STOCKTAKE_CONFLICT",
              "FROZEN_STOCK",
            ].map((t) => ({ value: t, label: t }))}
          />
        </Form.Item>
        <Form.Item>
          <QueryButton title="查询" loading={loading} onClick={search} />
        </Form.Item>
      </Form>

      <Table
        rowKey="id"
        loading={loading}
        dataSource={rows}
        scroll={{ x: 1100 }}
        columns={[
          { title: "时间", dataIndex: "occurredAt", width: 170 },
          { title: "类型", dataIndex: "exceptionType", width: 160 },
          { title: "物料", dataIndex: "ownerMaterialNo", width: 120 },
          { title: "数量", dataIndex: "exceptionQty", width: 80 },
          { title: "说明", dataIndex: "description", ellipsis: true },
          {
            title: "状态",
            width: 90,
            render: (_: unknown, r: WmsExceptionRow) => {
              const s = HANDLE_STATUS.find((x) => x.value === r.handleStatus);
              return <Tag color={s?.color ?? "default"}>{s?.label ?? r.handleStatus}</Tag>;
            },
          },
          { title: "关联单", dataIndex: "refNo", width: 120 },
        ]}
      />
    </Card>
  );
}
