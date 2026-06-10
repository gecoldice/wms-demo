import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  AutoComplete,
  Modal,
  Select,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { ConfirmButton } from './ActionIconButtons';
import { masterApi, type Location } from '../pages/master/api';
import { compactLocationCode, resolveLocationByInput } from '../pages/master/warehouse-location-utils';
import { inboundApi, type InboundOrder, type PutawayTask } from '../pages/inbound/api';

interface Props {
  order: InboundOrder;
  onUpdated: () => void;
}

export default function InboundPutawayPanel({ order, onUpdated }: Props) {
  const [tasks, setTasks] = useState<PutawayTask[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState<PutawayTask | null>(null);
  const [createForm] = Form.useForm();
  const [confirmForm] = Form.useForm();

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await inboundApi.listPutawayTasks({ inboundOrderId: order.id });
      setTasks(res.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [order.id]);

  useEffect(() => {
    masterApi.listLocations().then((r) => setLocations(r.data));
    loadTasks();
  }, [loadTasks]);

  async function createTask() {
    const v = await createForm.validateFields();
    const location = resolveLocationByInput(locations, v.toLocationCode);
    if (!location) {
      message.error('库位不存在');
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
      await loadTasks();
      onUpdated();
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
      message.success('上架完成');
      setConfirmOpen(null);
      confirmForm.resetFields();
      await loadTasks();
      onUpdated();
    } catch (e) {
      message.error(String(e));
    }
  }

  const pendingTasks = tasks.filter((t) => t.status === 'PENDING');
  const showPanel = ['RECEIVED', 'PUTAWAY', 'COMPLETED'].includes(order.status);

  if (!showPanel) return null;

  if (order.status === 'COMPLETED' && pendingTasks.length === 0 && tasks.length > 0) {
    return (
      <Card size="small" title="上架" style={{ marginBottom: 16 }}>
        <Typography.Text type="success">本单上架已全部完成</Typography.Text>
      </Card>
    );
  }

  if (!['RECEIVED', 'PUTAWAY'].includes(order.status) && pendingTasks.length === 0) {
    return null;
  }

  return (
    <>
      <Card
        size="small"
        title={`上架${pendingTasks.length ? ` · ${pendingTasks.length} 项待确认` : ''}`}
        extra={
          ['RECEIVED', 'PUTAWAY'].includes(order.status) && (
            <Button size="small" type="primary" onClick={() => setCreateOpen(true)}>
              新建上架任务
            </Button>
          )
        }
        style={{ marginBottom: 16 }}
      >
        {pendingTasks.length === 0 && tasks.length === 0 && (
          <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
            收货至暂存区后，可在此创建上架任务移至存储库位；若收货已直接入存储区则无需上架。
          </Typography.Paragraph>
        )}
        {tasks.length > 0 && (
          <Table
            size="small"
            rowKey="id"
            loading={loading}
            dataSource={tasks}
            pagination={false}
            scroll={{ x: true }}
            columns={[
              {
                title: '物料',
                render: (_, r) => r.receiveLine?.line?.ownerMaterialNo ?? '—',
              },
              { title: '数量', dataIndex: 'qty', width: 80 },
              {
                title: '状态',
                width: 90,
                render: (_, r) => (
                  <Tag color={r.status === 'CONFIRMED' ? 'green' : 'blue'}>
                    {r.status === 'CONFIRMED' ? '已上架' : '待上架'}
                  </Tag>
                ),
              },
              {
                title: '操作',
                width: 100,
                render: (_, r) =>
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
        )}
      </Card>

      <Modal title="创建上架任务" open={createOpen} onOk={createTask} onCancel={() => setCreateOpen(false)}>
        <Form form={createForm} layout="vertical">
          <Form.Item name="receiveLineId" label="收货行" rules={[{ required: true }]}>
            <Select
              options={(order.receiveLines ?? []).map((rl) => ({
                value: rl.id,
                label: `已收 ${rl.qty} · ${rl.goodsStatusCode}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="toLocationCode" label="目标库位" rules={[{ required: true }]}>
            <AutoComplete
              options={locations.map((l) => ({
                value: compactLocationCode(l.code),
                label: l.code,
              }))}
              placeholder="如 1A010101"
            />
          </Form.Item>
          <Form.Item name="qty" label="上架数量" rules={[{ required: true }]}>
            <InputNumber min={0.000001} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="goodsStatusCode" label="目标货物状态">
            <Select
              allowClear
              options={[
                { value: 'GOOD', label: 'GOOD 良好' },
                { value: 'QUALIFIED', label: 'QUALIFIED 合格品' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="确认上架" open={!!confirmOpen} onOk={confirmTask} onCancel={() => setConfirmOpen(null)}>
        <Form form={confirmForm} layout="vertical">
          <Form.Item name="goodsStatusCode" label="目标货物状态">
            <Select
              options={[
                { value: 'GOOD', label: 'GOOD 良好' },
                { value: 'QUALIFIED', label: 'QUALIFIED 合格品' },
              ]}
            />
          </Form.Item>
          <Form.Item name="idempotencyKey" label="幂等键">
            <Input placeholder="默认 putaway-{taskId}" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
