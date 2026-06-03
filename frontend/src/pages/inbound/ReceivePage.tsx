import { useEffect, useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { Link, useParams } from 'react-router-dom';
import { ReceiveConfirmButton } from '../../components/ActionIconButtons';
import { masterApi, type DictItem, type Location } from '../master/api';
import { inboundApi, type InboundOrder } from './api';

export default function ReceivePage() {
  const { id } = useParams<{ id: string }>();
  const [form] = Form.useForm();
  const [order, setOrder] = useState<InboundOrder | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [goodsStatuses, setGoodsStatuses] = useState<DictItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      inboundApi.getOrder(id),
      masterApi.listLocations(),
      masterApi.listDict('goods-status'),
    ])
      .then(([o, loc, gs]) => {
        setOrder(o.data);
        setLocations(loc.data);
        setGoodsStatuses(gs.data);
        if (o.data.status === 'PENDING') {
          message.info('请先「开始收货」再录入收货行');
        }
        form.setFieldsValue({
          goodsStatusCode: 'GOOD',
        });
      })
      .catch((e) => message.error(String(e)));
  }, [id, form]);

  async function submitReceive() {
    if (!id || !order) return;
    const v = await form.validateFields();
    setLoading(true);
    try {
      if (order.status === 'PENDING') {
        await inboundApi.startReceive(id);
      }
      const idempotencyKey =
        v.idempotencyKey ||
        `rcv-${id}-${v.lineId}-${Date.now()}`;
      await inboundApi.receive(id, [
        {
          lineId: v.lineId,
          locationId: v.locationId,
          qty: v.qty,
          idempotencyKey,
          goodsStatusCode: v.goodsStatusCode ?? 'GOOD',
          palletBarcode: v.palletBarcode,
          cartonNo: v.cartonNo,
        },
      ]);
      message.success('收货成功（默认状态：待质检）');
      const refreshed = await inboundApi.getOrder(id);
      setOrder(refreshed.data);
      form.setFieldsValue({ qty: undefined, idempotencyKey: undefined });
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }

  if (!order) return <Card loading />;

  return (
    <Card
      title={`收货 · ${order.orderNo}`}
      extra={
        <Space>
          <Tag>{order.status}</Tag>
          <Link to="/inbound">返回列表</Link>
          {['RECEIVED', 'PUTAWAY'].includes(order.status) && (
            <Link to={`/putaway?orderId=${order.id}`}>去上架</Link>
          )}
        </Space>
      }
    >
      <Typography.Paragraph type="secondary">
        ASN: {order.asn?.asnNo ?? order.asnId} · 实收不得超过预约 · 重复提交同一幂等键不会重复加库存
      </Typography.Paragraph>

      <Table
        size="small"
        rowKey="id"
        style={{ marginBottom: 16 }}
        dataSource={order.lines}
        pagination={false}
        columns={[
          { title: '物料号', dataIndex: 'ownerMaterialNo' },
          { title: '批号', dataIndex: 'batchNo' },
          { title: '预约', dataIndex: 'expectedQty' },
          { title: '已收', dataIndex: 'receivedQty' },
        ]}
      />

      <Form form={form} layout="vertical" style={{ maxWidth: 520 }}>
        <Form.Item name="lineId" label="收货明细行" rules={[{ required: true }]}>
          <Select
            options={order.lines.map((l) => ({
              value: l.id,
              label: `${l.ownerMaterialNo} 批${l.batchNo ?? '-'} (余${Number(l.expectedQty) - Number(l.receivedQty)})`,
            }))}
          />
        </Form.Item>
        <Form.Item name="locationId" label="收货库位" rules={[{ required: true }]}>
          <Select
            showSearch
            optionFilterProp="label"
            options={locations.map((l) => ({
              value: l.id,
              label: l.code,
            }))}
          />
        </Form.Item>
        <Form.Item name="qty" label="实收数量" rules={[{ required: true }]}>
          <InputNumber min={0.000001} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          name="goodsStatusCode"
          label="货物状态"
          initialValue="PENDING_QC"
          rules={[{ required: true }]}
          extra="默认待质检（PENDING_QC）"
        >
          <Select
            options={goodsStatuses.map((g) => ({
              value: g.code,
              label: `${g.code} ${g.name ?? ''}`,
            }))}
          />
        </Form.Item>
        <Form.Item name="palletBarcode" label="托盘条码">
          <Input />
        </Form.Item>
        <Form.Item name="cartonNo" label="箱号">
          <Input />
        </Form.Item>
        <Form.Item
          name="idempotencyKey"
          label="幂等键"
          extra="同一键重复提交不会重复入账"
        >
          <Input placeholder="留空则自动生成" />
        </Form.Item>
        <ReceiveConfirmButton
          title="确认收货"
          loading={loading}
          disabled={!['PENDING', 'RECEIVING'].includes(order.status)}
          onClick={submitReceive}
        />
      </Form>

      {order.receiveLines && order.receiveLines.length > 0 && (
        <>
          <Typography.Title level={5} style={{ marginTop: 24 }}>
            已收记录
          </Typography.Title>
          <Table
            size="small"
            rowKey="id"
            dataSource={order.receiveLines}
            columns={[
              { title: '数量', dataIndex: 'qty' },
              { title: '状态', dataIndex: 'goodsStatusCode' },
              { title: '库位 ID', dataIndex: 'locationId', ellipsis: true },
            ]}
          />
        </>
      )}
    </Card>
  );
}
