import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import { Link, useSearchParams } from 'react-router-dom';
import { AddButton, ConfirmButton } from '../../components/ActionIconButtons';
import { masterApi, type Location } from '../master/api';
import { inboundApi, type InboundOrder, type PutawayTask } from '../inbound/api';

const STATUS_LABEL: Record<string, string> = {
  PENDING: '待上架',
  CONFIRMED: '已确认',
};

export default function PutawayPage() {
  const [searchParams] = useSearchParams();
  const orderIdParam = searchParams.get('orderId') ?? undefined;
  const [tasks, setTasks] = useState<PutawayTask[]>([]);
  const [order, setOrder] = useState<InboundOrder | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState<PutawayTask | null>(null);
  const [createForm] = Form.useForm();
  const [confirmForm] = Form.useForm();

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await inboundApi.listPutawayTasks({
        inboundOrderId: orderIdParam,
      });
      setTasks(res.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [orderIdParam]);

  useEffect(() => {
    masterApi.listLocations().then((r) => setLocations(r.data));
    loadTasks();
    if (orderIdParam) {
      inboundApi.getOrder(orderIdParam).then((r) => setOrder(r.data));
    }
  }, [orderIdParam, loadTasks]);

  async function createTask() {
    if (!order) return;
    const v = await createForm.validateFields();
    try {
      await inboundApi.createPutawayTasks(order.id, [
        {
          receiveLineId: v.receiveLineId,
          toLocationId: v.toLocationId,
          qty: v.qty,
          goodsStatusCode: v.goodsStatusCode,
        },
      ]);
      message.success('上架任务已创建');
      setCreateOpen(false);
      createForm.resetFields();
      loadTasks();
      const refreshed = await inboundApi.getOrder(order.id);
      setOrder(refreshed.data);
    } catch (e) {
      message.error(String(e));
    }
  }

  async function confirmTask() {
    if (!confirmOpen) return;
    const v = await confirmForm.validateFields();
    try {
      await inboundApi.confirmPutaway(confirmOpen.id, {
        goodsStatusCode: v.goodsStatusCode,
        idempotencyKey: v.idempotencyKey || `putaway-${confirmOpen.id}`,
      });
      message.success('上架完成（库存已 transfer）');
      setConfirmOpen(null);
      confirmForm.resetFields();
      loadTasks();
      if (orderIdParam) {
        const refreshed = await inboundApi.getOrder(orderIdParam);
        setOrder(refreshed.data);
      }
    } catch (e) {
      message.error(String(e));
    }
  }

  return (
    <Card
      title="上架任务"
      extra={
        <Space>
          <Link to="/inbound">入库单</Link>
          {order && (
            <AddButton title={`新建任务 · ${order.orderNo}`} onClick={() => setCreateOpen(true)} />
          )}
        </Space>
      }
    >
      {order && (
        <p style={{ color: '#666', marginBottom: 12 }}>
          入库单 {order.orderNo} · 状态 {order.status} · 上架至存储区须改状态为 GOOD/QUALIFIED
        </p>
      )}

      <Table
        rowKey="id"
        loading={loading}
        dataSource={tasks}
        columns={[
          {
            title: '入库单',
            render: (_: unknown, r: PutawayTask) => r.inboundOrder?.orderNo,
          },
          {
            title: '物料',
            render: (_: unknown, r: PutawayTask) =>
              r.receiveLine?.line?.ownerMaterialNo,
          },
          { title: '数量', dataIndex: 'qty', width: 80 },
          {
            title: '源→目标库位',
            render: (_: unknown, r: PutawayTask) =>
              `${r.fromLocationId.slice(0, 8)}… → ${r.toLocationId.slice(0, 8)}…`,
          },
          {
            title: '状态',
            width: 90,
            render: (_: unknown, r: PutawayTask) => (
              <Tag color={r.status === 'CONFIRMED' ? 'green' : 'blue'}>
                {STATUS_LABEL[r.status] ?? r.status}
              </Tag>
            ),
          },
          {
            title: '操作',
            width: 100,
            render: (_: unknown, r: PutawayTask) =>
              r.status === 'PENDING' ? (
                <ConfirmButton
                  title="确认上架"
                  size="small"
                  onClick={() => {
                    setConfirmOpen(r);
                    confirmForm.setFieldsValue({
                      goodsStatusCode: r.receiveLine?.goodsStatusCode,
                    });
                  }}
                />
              ) : null,
          },
        ]}
      />

      <Modal
        title="创建上架任务"
        open={createOpen}
        onOk={createTask}
        onCancel={() => setCreateOpen(false)}
      >
        <Form form={createForm} layout="vertical">
          <Form.Item
            name="receiveLineId"
            label="收货行"
            rules={[{ required: true }]}
          >
            <Select
              options={(order?.receiveLines ?? []).map((rl) => ({
                value: rl.id,
                label: `已收 ${rl.qty} · 状态 ${rl.goodsStatusCode}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="toLocationId"
            label="目标库位"
            rules={[{ required: true }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={locations.map((l) => ({
                value: l.id,
                label: l.code,
              }))}
            />
          </Form.Item>
          <Form.Item name="qty" label="上架数量" rules={[{ required: true }]}>
            <InputNumber min={0.000001} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="goodsStatusCode" label="目标货物状态（存储区必填 GOOD/QUALIFIED）">
            <Select
              allowClear
              options={[
                { value: 'GOOD', label: 'GOOD 良好' },
                { value: 'QUALIFIED', label: 'QUALIFIED 合格品' },
                { value: 'PENDING_QC', label: 'PENDING_QC 待质检' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="确认上架"
        open={!!confirmOpen}
        onOk={confirmTask}
        onCancel={() => setConfirmOpen(null)}
      >
        <Form form={confirmForm} layout="vertical">
          <Form.Item
            name="goodsStatusCode"
            label="目标货物状态"
            extra="待检区→存储区请选择 GOOD 或 QUALIFIED"
          >
            <Select
              options={[
                { value: 'GOOD', label: 'GOOD 良好' },
                { value: 'QUALIFIED', label: 'QUALIFIED 合格品' },
                { value: 'PENDING_QC', label: 'PENDING_QC 待质检' },
              ]}
            />
          </Form.Item>
          <Form.Item name="idempotencyKey" label="幂等键">
            <Input placeholder="默认 putaway-{taskId}" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
