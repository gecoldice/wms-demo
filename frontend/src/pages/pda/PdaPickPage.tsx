import { useCallback, useEffect, useState } from 'react';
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
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmButton, ShipButton } from '../../components/ActionIconButtons';
import { useAuth } from '../../auth/AuthContext';
import { masterApi } from '../master/api';
import { outboundApi, type OutboundOrder, type PickTask } from '../outbound/api';

export default function PdaPickPage() {
  const { can } = useAuth();
  const [searchParams] = useSearchParams();
  const orderIdParam = searchParams.get('orderId') ?? '';
  const [orders, setOrders] = useState<OutboundOrder[]>([]);
  const [order, setOrder] = useState<OutboundOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  const loadOrder = useCallback(async (id: string) => {
    try {
      const res = await outboundApi.getOrder(id);
      setOrder(res.data);
    } catch (e) {
      message.error(String(e));
    }
  }, []);

  useEffect(() => {
    masterApi.listOwners().then((r) => {
      const first = r.data[0]?.id;
      if (first) {
        outboundApi.listOrders(first).then((o) => {
          const active = o.data.filter((x) =>
            ['PICK_PENDING', 'SHORTAGE', 'PICKING'].includes(x.status),
          );
          setOrders(active);
        });
      }
    });
  }, []);

  useEffect(() => {
    if (orderIdParam) loadOrder(orderIdParam);
  }, [orderIdParam, loadOrder]);

  const pendingTasks =
    order?.pickTasks?.filter((t) => t.status === 'PENDING') ?? [];

  async function scanPick() {
    if (!order) return;
    const v = await form.validateFields();
    setLoading(true);
    try {
      const idempotencyKey = `pda-pick-${order.id}-${v.pickTaskId}-${Date.now()}`;
      await outboundApi.scanPick(order.id, {
        pickTaskId: v.pickTaskId,
        locationCode: v.locationCode,
        skuBarcode: v.skuBarcode,
        batchNo: v.batchNo,
        pickedQty: v.pickedQty,
        idempotencyKey,
      });
      message.success('扫码拣货成功');
      await loadOrder(order.id);
      form.resetFields(['locationCode', 'skuBarcode', 'batchNo', 'pickedQty']);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }

  async function confirmShip() {
    if (!order) return;
    setLoading(true);
    try {
      await outboundApi.confirmShip(order.id);
      message.success('PDA 确认发货完成，库存已扣减');
      await loadOrder(order.id);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card
      title="PDA 扫码拣货"
      extra={
        <Space>
          <Link to="/outbound">出库单</Link>
          <Select
            style={{ width: 280 }}
            placeholder="选择待拣货出库单"
            value={order?.id}
            onChange={(id) => loadOrder(id)}
            options={orders.map((o) => ({
              value: o.id,
              label: `${o.orderNo} ${o.customerOrderNo ?? ''} [${o.status}]`,
            }))}
          />
        </Space>
      }
    >
      {!order ? (
        <Typography.Text type="secondary">
          请选择待拣货出库单，或通过出库单列表进入
        </Typography.Text>
      ) : (
        <>
          <Typography.Paragraph>
            单号: <Tag>{order.orderNo}</Tag>
            客户订单: {order.customerOrderNo ?? '-'} · 状态: {order.status}
          </Typography.Paragraph>

          <Table
            size="small"
            rowKey="id"
            style={{ marginBottom: 16 }}
            dataSource={pendingTasks}
            pagination={false}
            columns={[
              {
                title: '任务',
                dataIndex: 'id',
                ellipsis: true,
                render: (v: string) => v.slice(0, 8),
              },
              { title: '数量', dataIndex: 'qty' },
              {
                title: '库位',
                render: (_: unknown, r: PickTask) =>
                  r.inventory?.location?.code ?? r.locationId.slice(0, 8),
              },
            ]}
          />

          {pendingTasks.length > 0 ? (
            <Form form={form} layout="vertical">
              <Form.Item
                name="pickTaskId"
                label="拣货任务"
                rules={[{ required: true }]}
              >
                <Select
                  options={pendingTasks.map((t) => ({
                    value: t.id,
                    label: `${t.inventory?.location?.code ?? t.locationId.slice(0, 8)} × ${t.qty}`,
                  }))}
                />
              </Form.Item>
              <Form.Item
                name="locationCode"
                label="扫描库位码"
                rules={[{ required: true }]}
              >
                <Input placeholder="扫库位条码" autoFocus />
              </Form.Item>
              <Form.Item
                name="skuBarcode"
                label="扫描商品条码"
                rules={[{ required: true }]}
              >
                <Input placeholder="扫物料/箱码条码" />
              </Form.Item>
              <Form.Item name="batchNo" label="批次（批次管控物料）">
                <Input placeholder="可选" />
              </Form.Item>
              <Form.Item name="pickedQty" label="实际拣货数量">
                <InputNumber min={0.000001} style={{ width: '100%' }} />
              </Form.Item>
              <Button
                type="primary"
                loading={loading}
                onClick={scanPick}
                block
                size="large"
              >
                扫码确认拣货
              </Button>
            </Form>
          ) : order.status === 'PICKED' ? (
            <Space direction="vertical" style={{ width: '100%' }}>
              <Typography.Text type="success">全部拣货完成</Typography.Text>
              {can('outbound.verify.execute') && (
              <ConfirmButton
                title="一键复核全部（可选）"
                loading={loading}
                onClick={async () => {
                  if (!order.pickTasks) return;
                  const picked = order.pickTasks.filter((t) => t.status === 'PICKED');
                  const verified = new Set(order.verifyRecords?.map((v) => v.pickTaskId));
                  const todo = picked.filter((t) => !verified.has(t.id));
                  if (!todo.length) {
                    message.info('已全部复核');
                    return;
                  }
                  setLoading(true);
                  try {
                    await outboundApi.verify(
                      order.id,
                      todo.map((t) => ({
                        pickTaskId: t.id,
                        verifiedQty: Number(t.qty),
                        idempotencyKey: `verify-${t.id}`,
                      })),
                    );
                    message.success('复核完成');
                    await loadOrder(order.id);
                  } catch (e) {
                    message.error(String(e));
                  } finally {
                    setLoading(false);
                  }
                }}
              />
              )}
              <ShipButton
                title="PDA 确认发货（扣库存）"
                loading={loading}
                onClick={confirmShip}
              />
            </Space>
          ) : (
            <Typography.Text type="secondary">
              {order.status === 'COMPLETED' ? '出库已完成' : '当前无待拣货任务'}
            </Typography.Text>
          )}
        </>
      )}
    </Card>
  );
}
