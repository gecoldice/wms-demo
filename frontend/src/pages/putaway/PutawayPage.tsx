import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  AutoComplete,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { Link, useSearchParams } from 'react-router-dom';
import { AddButton, ConfirmButton } from '../../components/ActionIconButtons';
import { masterApi, type Location } from '../master/api';
import { compactLocationCode, resolveLocationByInput } from '../master/warehouse-location-utils';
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
  const [pendingOnly, setPendingOnly] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState<PutawayTask | null>(null);
  const [createForm] = Form.useForm();
  const [confirmForm] = Form.useForm();

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await inboundApi.listPutawayTasks({
        inboundOrderId: orderIdParam,
        status: pendingOnly ? 'PENDING' : undefined,
      });
      setTasks(res.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [orderIdParam, pendingOnly]);

  useEffect(() => {
    masterApi.listLocations().then((r) => setLocations(r.data));
    loadTasks();
    if (orderIdParam) {
      inboundApi.getOrder(orderIdParam).then((r) => setOrder(r.data));
    } else {
      setOrder(null);
    }
  }, [orderIdParam, loadTasks]);

  const filteredTasks = useMemo(() => {
    if (!pendingOnly) return tasks;
    return tasks.filter((t) => t.status === 'PENDING');
  }, [tasks, pendingOnly]);

  async function createTask() {
    if (!order) return;
    const v = await createForm.validateFields();
    const location = resolveLocationByInput(locations, v.toLocationCode);
    if (!location) {
      message.error('库位不存在，请检查编码（支持 1A010101 或 1A-01-01-01）');
      return;
    }
    try {
      await inboundApi.createPutawayTasks(order.id, [
        {
          receiveLineId: v.receiveLineId,
          toLocationId: location.id,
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

  const allDoneForOrder =
    order &&
    order.status === 'COMPLETED' &&
    filteredTasks.length === 0 &&
    pendingOnly;

  return (
    <Card
      className="page-scroll-card"
      title="上架任务（待办）"
      extra={
        <Space wrap>
          <span>
            仅待办
            <Switch
              size="small"
              style={{ marginLeft: 8 }}
              checked={pendingOnly}
              onChange={setPendingOnly}
            />
          </span>
          <Link to="/inbound">入库单</Link>
          {order && (
            <>
              <Link to={`/inbound/${order.id}/receive`}>收货页上架</Link>
              <AddButton title={`新建任务 · ${order.orderNo}`} onClick={() => setCreateOpen(true)} />
            </>
          )}
        </Space>
      }
    >
      <div className="page-scroll-body">
        <Typography.Paragraph type="secondary">
          默认仅显示待确认的上架任务。若已在收货页完成上架，此处不会出现已完成任务。
          收货直接入存储库位时，通常无需单独上架。
        </Typography.Paragraph>

        {order && (
          <p style={{ color: '#666', marginBottom: 12 }}>
            入库单 {order.orderNo} · 状态 {order.status}
          </p>
        )}

        {allDoneForOrder && (
          <Typography.Paragraph type="success" style={{ marginBottom: 12 }}>
            该入库单上架已全部完成，可在收货页「上架」页签查看记录。
          </Typography.Paragraph>
        )}

        <Table
          rowKey="id"
          loading={loading}
          dataSource={filteredTasks}
          scroll={{ x: 'max-content' }}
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
      </div>

      <Modal
        title="创建上架任务"
        open={createOpen}
        onOk={createTask}
        onCancel={() => setCreateOpen(false)}
      >
        <Form form={createForm} layout="vertical">
          <Form.Item name="receiveLineId" label="收货行" rules={[{ required: true }]}>
            <Select
              options={(order?.receiveLines ?? []).map((rl) => ({
                value: rl.id,
                label: `已收 ${rl.qty} · 状态 ${rl.goodsStatusCode}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="toLocationCode"
            label="目标库位"
            rules={[{ required: true, message: '请输入库位编码' }]}
          >
            <AutoComplete
              options={locations.map((l) => ({
                value: compactLocationCode(l.code),
                label: l.code,
              }))}
              placeholder="如 1A010101（可无横杠）"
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
