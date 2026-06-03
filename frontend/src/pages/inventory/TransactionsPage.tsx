import { useCallback, useEffect, useState } from "react";
import {
  Card,
  Form,
  Input,
  Select,
  Space,
  Table,
  message,
} from "antd";
import { useSearchParams } from "react-router-dom";
import { QueryButton } from "../../components/ActionIconButtons";
import { masterApi, type Owner } from "../master/api";
import { inventoryApi, type InventoryTransaction } from "./api";

export default function TransactionsPage() {
  const [form] = Form.useForm();
  const [owners, setOwners] = useState<Owner[]>([]);
  const [rows, setRows] = useState<InventoryTransaction[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [searchParams] = useSearchParams();

  const load = useCallback(
    async (
      p: number,
      ps: number,
      override?: { ownerId?: string; inventoryId?: string; txnType?: string },
    ) => {
      const v = { ...form.getFieldsValue(), ...override };
      if (!v.ownerId) return;
      setLoading(true);
      try {
        const res = await inventoryApi.transactions({
          ownerId: v.ownerId,
          inventoryId: v.inventoryId,
          txnType: v.txnType,
          page: p,
          pageSize: ps,
        });
        setRows(res.data);
        setTotal(res.total);
        setPage(p);
        setPageSize(ps);
      } catch (e) {
        message.error(String(e));
      } finally {
        setLoading(false);
      }
    },
    [form, pageSize],
  );

  useEffect(() => {
    masterApi
      .listOwners()
      .then((r) => {
        setOwners(r.data);
        const ownerId = searchParams.get("ownerId") ?? r.data[0]?.id;
        const inventoryId = searchParams.get("inventoryId") ?? undefined;
        form.setFieldsValue({ ownerId, inventoryId });
        if (ownerId) load(1, pageSize, { ownerId, inventoryId });
      })
      .catch((e) => message.error(String(e)));
  }, [form, searchParams, load, pageSize]);

  return (
    <Card title="库存流水">
      <Form form={form} className="query-fields-inline" layout="inline" size="small">
        <Form.Item name="ownerId" label="货主" rules={[{ required: true }]}>
          <Select
            showSearch
            optionFilterProp="label"
            options={owners.map((o) => ({
              value: o.id,
              label: `${o.code} ${o.name}`,
            }))}
          />
        </Form.Item>
        <Form.Item name="inventoryId" label="库存 ID">
          <Input allowClear />
        </Form.Item>
        <Form.Item name="txnType" label="事务类型">
          <Select
            allowClear
            options={[
              "RECEIVE",
              "INCREASE",
              "DECREASE",
              "PICK",
              "TRANSFER_OUT",
              "TRANSFER_IN",
              "PUTAWAY_OUT",
              "PUTAWAY_IN",
              "ADJUST",
            ].map((t) => ({ value: t, label: t }))}
          />
        </Form.Item>
        <Form.Item className="query-fields-action-item">
          <Space>
            <QueryButton title="查询" onClick={() => load(1, pageSize)} />
          </Space>
        </Form.Item>
      </Form>

      <Table
        rowKey="id"
        loading={loading}
        dataSource={rows}
        scroll={{ x: 1200 }}
        pagination={{
          current: page,
          pageSize,
          total,
          onChange: (p, ps) => load(p, ps),
        }}
        columns={[
          { title: "时间", dataIndex: "createdAt", width: 180 },
          { title: "类型", dataIndex: "txnType", width: 110 },
          { title: "变动", dataIndex: "qtyDelta", width: 90 },
          { title: "前", dataIndex: "qtyBefore", width: 80 },
          { title: "后", dataIndex: "qtyAfter", width: 80 },
          { title: "单据类型", dataIndex: "refType", width: 100 },
          { title: "状态前→后", width: 140, render: (_: unknown, r: InventoryTransaction) =>
            `${r.goodsStatusBefore ?? "-"} → ${r.goodsStatusAfter ?? "-"}`,
          },
          { title: "备注", dataIndex: "remark", ellipsis: true },
        ]}
      />
    </Card>
  );
}
