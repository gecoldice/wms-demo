import { useEffect, useState } from 'react';
import {
  Card,
  Form,
  Input,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import { Link } from 'react-router-dom';
import { QueryButton, ResetButton } from '../../components/ActionIconButtons';
import RelatedDataSelect, { ENTITY_SELECT } from '../../components/RelatedDataSelect';
import { useAuth } from '../../auth/AuthContext';
import { masterApi, type Owner } from '../master/api';
import { outboundApi, type OutboundOrder } from './api';

const STATUS_LABEL: Record<string, string> = {
  DRAFT: '新建',
  ALLOC_PENDING: '待分配',
  SHORTAGE: '缺货',
  PICK_PENDING: '待拣货',
  PICKING: '拣货中',
  PICKED: '已拣货',
  VERIFIED: '已复核',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
};

export default function OutboundQueryPage() {
  const { can } = useAuth();
  const [form] = Form.useForm();
  const [owners, setOwners] = useState<Owner[]>([]);
  const [rows, setRows] = useState<OutboundOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    masterApi
      .listOwners()
      .then((r) => {
        setOwners(r.data);
        if (r.data[0]) {
          form.setFieldsValue({ ownerId: r.data[0].id });
          search(1, r.data[0].id);
        }
      })
      .catch((e) => message.error(String(e)));
  }, [form]);

  async function search(p = page, ownerId?: string) {
    const v = form.getFieldsValue();
    const oid = ownerId ?? v.ownerId;
    if (!oid) return;
    setLoading(true);
    try {
      const res = await outboundApi.query({
        ownerId: oid,
        status: v.status,
        orderNo: v.orderNo,
        customerOrderNo: v.customerOrderNo,
        ownerMaterialNo: v.ownerMaterialNo,
        batchNo: v.batchNo,
        page: p,
        pageSize: 20,
      });
      setRows(res.data);
      setTotal(res.total);
      setPage(p);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card
      title="出库查询"
      extra={
        <Link to="/outbound">返回出库列表</Link>
      }
    >
      <Form form={form} className="query-fields-inline" layout="inline" size="small" onFinish={() => search(1)}>
        <Form.Item name="ownerId" label="货主" rules={[{ required: true }]}>
          <RelatedDataSelect items={owners} config={ENTITY_SELECT.owner} />
        </Form.Item>
        <Form.Item name="status" label="状态">
          <Select
            allowClear
            options={Object.entries(STATUS_LABEL).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        </Form.Item>
        <Form.Item name="orderNo" label="出库单号">
          <Input placeholder="OUT..." />
        </Form.Item>
        <Form.Item name="customerOrderNo" label="客户订单号">
          <Input />
        </Form.Item>
        <Form.Item name="ownerMaterialNo" label="物料号">
          <Input />
        </Form.Item>
        <Form.Item name="batchNo" label="批号">
          <Input />
        </Form.Item>
        <Form.Item className="query-fields-action-item">
          <Space>
            <QueryButton htmlType="submit" loading={loading} title="查询" />
            <ResetButton title="重置" onClick={() => form.resetFields()} />
          </Space>
        </Form.Item>
      </Form>

      <Table
        rowKey="id"
        loading={loading}
        dataSource={rows}
        pagination={{
          current: page,
          total,
          pageSize: 20,
          onChange: (p) => search(p),
        }}
        columns={[
          { title: '单号', dataIndex: 'orderNo', width: 160 },
          { title: '客户订单号', dataIndex: 'customerOrderNo' },
          {
            title: '状态',
            render: (_: unknown, r: OutboundOrder) => (
              <Tag>{STATUS_LABEL[r.status] ?? r.status}</Tag>
            ),
          },
          {
            title: '明细',
            render: (_: unknown, r: OutboundOrder) =>
              r.lines
                ?.map((l) => `${l.ownerMaterialNo}/${l.batchNo ?? '-'}×${l.orderedQty}`)
                .join('; '),
          },
          {
            title: '操作',
            width: 160,
            render: (_: unknown, r: OutboundOrder) => (
              <Space size={4}>
                {['PICK_PENDING', 'PICKING'].includes(r.status) && (
                  <Link to={`/outbound/${r.id}/pick`}>拣货</Link>
                )}
                {r.status === 'PICKED' && can('outbound.verify.execute') && (
                  <Link to={`/outbound/${r.id}/verify`}>复核</Link>
                )}
              </Space>
            ),
          },
        ]}
      />
    </Card>
  );
}
