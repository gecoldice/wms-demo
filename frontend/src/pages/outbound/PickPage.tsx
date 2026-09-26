import { useEffect, useMemo, useState } from 'react';
import {
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { Link, useParams } from 'react-router-dom';
import { ConfirmButton, VerifyActionButton } from '../../components/ActionIconButtons';
import { useAuth } from '../../auth/AuthContext';
import { masterApi, type Location } from '../master/api';
import { outboundApi, type OutboundOrder, type PickListItem, type PickTask } from './api';

export default function PickPage() {
  const { can } = useAuth();
  const { id } = useParams<{ id: string }>();
  const [form] = Form.useForm();
  const [order, setOrder] = useState<OutboundOrder | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(false);
  const [pickListOpen, setPickListOpen] = useState(false);
  const [pickList, setPickList] = useState<PickListItem[]>([]);

  const locationMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const l of locations) m.set(l.id, l.code);
    return m;
  }, [locations]);

  async function refresh() {
    if (!id) return;
    const o = await outboundApi.getOrder(id);
    setOrder(o.data);
  }

  useEffect(() => {
    if (!id) return;
    Promise.all([outboundApi.getOrder(id), masterApi.listLocations()])
      .then(([o, loc]) => {
        setOrder(o.data);
        setLocations(loc.data);
      })
      .catch((e) => message.error(String(e)));
  }, [id]);

  async function pickOne(
    task: PickTask,
    opts?: { pickedQty?: number; locationCode?: string; cartonNo?: string },
  ) {
    if (!id) return;
    setLoading(true);
    try {
      await outboundApi.pick(id, [
        {
          pickTaskId: task.id,
          pickedQty: opts?.pickedQty ?? Number(task.qty),
          idempotencyKey: `pick-${task.id}`,
          locationCode: opts?.locationCode,
          cartonNo: opts?.cartonNo,
        },
      ]);
      message.success('拣货确认成功');
      await refresh();
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }

  async function pickAll() {
    if (!id || !order?.pickTasks) return;
    const pending = order.pickTasks.filter((t) => t.status === 'PENDING');
    if (!pending.length) {
      message.info('无待拣货任务');
      return;
    }
    setLoading(true);
    try {
      await outboundApi.pick(
        id,
        pending.map((t) => ({
          pickTaskId: t.id,
          pickedQty: Number(t.qty),
          idempotencyKey: `pick-${t.id}`,
        })),
      );
      message.success('全部拣货完成');
      await refresh();
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }

  async function pickWithScan() {
    if (!id || !order) return;
    const v = await form.validateFields();
    const task = order.pickTasks?.find((t) => t.id === v.pickTaskId);
    if (!task) {
      message.error('任务不存在');
      return;
    }
    await pickOne(task, {
      pickedQty: v.pickedQty,
      locationCode: v.locationCode,
      cartonNo: v.cartonNo,
    });
    form.resetFields(['locationCode', 'cartonNo', 'pickedQty']);
  }

  async function showPickList() {
    if (!id) return;
    try {
      const res = await outboundApi.printPickList(id);
      setPickList(res.data.items);
      setPickListOpen(true);
    } catch (e) {
      message.error(String(e));
    }
  }

  if (!order) return <Card loading />;

  const pendingTasks = order.pickTasks?.filter((t) => t.status === 'PENDING') ?? [];

  return (
    <Card
      title={`拣货 · ${order.orderNo}`}
      extra={
        <Space>
          <Tag color={order.status === 'SHORTAGE' ? 'volcano' : undefined}>
            {order.status}
          </Tag>
          <Link to="/outbound">返回列表</Link>
          <ConfirmButton size="small" title="打印拣货单" onClick={showPickList} />
          {order.status === 'PICKED' && can('outbound.verify.execute') && (
            <Link to={`/outbound/${order.id}/verify`}>
              <VerifyActionButton title="去复核" size="small" />
            </Link>
          )}
        </Space>
      }
    >
      <Typography.Paragraph type="secondary">
        FIFO 先进先出分配 · 拣货不扣库存，出库确认时扣减 · 支持部分拣货（短拣自动落异常）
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
          { title: '订购', dataIndex: 'orderedQty' },
          { title: '已分配', dataIndex: 'allocatedQty' },
          { title: '已拣', dataIndex: 'pickedQty' },
        ]}
      />

      <Space style={{ marginBottom: 16 }}>
        <ConfirmButton
          title="一键确认全部拣货"
          loading={loading}
          disabled={!pendingTasks.length}
          onClick={pickAll}
        />
      </Space>

      <Table
        size="small"
        rowKey="id"
        dataSource={order.pickTasks ?? []}
        pagination={false}
        columns={[
          {
            title: '库位',
            render: (_: unknown, r: PickTask) =>
              locationMap.get(r.locationId) ?? r.locationId.slice(0, 8),
          },
          { title: '数量', dataIndex: 'qty' },
          {
            title: '状态',
            render: (_: unknown, r: PickTask) => (
              <Tag color={r.status === 'PICKED' ? 'green' : 'blue'}>{r.status}</Tag>
            ),
          },
          {
            title: '操作',
            render: (_: unknown, r: PickTask) =>
              r.status === 'PENDING' ? (
                <ConfirmButton
                  size="small"
                  loading={loading}
                  title="确认拣货"
                  onClick={() => pickOne(r)}
                />
              ) : (
                '-'
              ),
          },
        ]}
      />

      {pendingTasks.length > 0 && (
        <>
          <Typography.Title level={5} style={{ marginTop: 24 }}>
            PC 手工核销 / 扫码拣货
          </Typography.Title>
          <Form form={form} layout="vertical" style={{ maxWidth: 520 }}>
            <Form.Item
              name="pickTaskId"
              label="拣货任务"
              rules={[{ required: true }]}
            >
              <Select
                placeholder="选择拣货任务"
                options={pendingTasks.map((t) => ({
                  value: t.id,
                  label: `${locationMap.get(t.locationId) ?? t.locationId.slice(0, 8)} × ${t.qty}`,
                }))}
              />
            </Form.Item>
            <Form.Item name="locationCode" label="库位码（扫码校验）">
              <Input placeholder="扫库位条码" />
            </Form.Item>
            <Form.Item name="cartonNo" label="箱号">
              <Input />
            </Form.Item>
            <Form.Item name="pickedQty" label="实际拣货数量（可短拣）">
              <InputNumber min={0.000001} style={{ width: '100%' }} />
            </Form.Item>
            <ConfirmButton title="确认拣货" loading={loading} onClick={pickWithScan} />
          </Form>
        </>
      )}

      <Modal
        title={`拣货单 · ${order.orderNo}`}
        open={pickListOpen}
        onCancel={() => setPickListOpen(false)}
        footer={null}
        width={720}
      >
        <Table
          size="small"
          rowKey="pickTaskId"
          dataSource={pickList}
          pagination={false}
          columns={[
            { title: '库位', dataIndex: 'locationCode' },
            { title: '物料号', dataIndex: 'ownerMaterialNo' },
            { title: '批号', dataIndex: 'batchNo' },
            { title: '数量', dataIndex: 'qty' },
            { title: '名称', dataIndex: 'skuName' },
          ]}
        />
      </Modal>
    </Card>
  );
}
