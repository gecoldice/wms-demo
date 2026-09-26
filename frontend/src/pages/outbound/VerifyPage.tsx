import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Card,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { Link, useParams } from 'react-router-dom';
import { ConfirmButton, ShipButton } from '../../components/ActionIconButtons';
import { useAuth } from '../../auth/AuthContext';
import { outboundApi, type OutboundOrder, type PickTask } from './api';

export default function VerifyPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [order, setOrder] = useState<OutboundOrder | null>(null);
  const [loading, setLoading] = useState(false);

  const verifiedIds = useMemo(
    () => new Set(order?.verifyRecords?.map((v) => v.pickTaskId) ?? []),
    [order],
  );

  const selfPicked = useMemo(() => {
    if (!user?.id || !order?.pickTasks) return false;
    return order.pickTasks.some((t) => t.operatorId === user.id);
  }, [order, user?.id]);

  async function refresh() {
    if (!id) return;
    const o = await outboundApi.getOrder(id);
    setOrder(o.data);
  }

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    outboundApi
      .getOrder(id)
      .then((o) => {
        if (cancelled) return;
        setOrder(o.data);
        if (o.data.status !== 'PICKED' && o.data.status !== 'VERIFIED') {
          message.warning('当前状态不可复核，请先完成拣货');
        }
      })
      .catch((e) => message.error(String(e)));
    return () => {
      cancelled = true;
    };
  }, [id]);

  function locationOf(task: PickTask): string {
    return task.inventory?.location?.code ?? task.locationId.slice(0, 8);
  }

  async function verifyTask(task: PickTask) {
    if (!id) return;
    setLoading(true);
    try {
      await outboundApi.verify(
        id,
        [
          {
            pickTaskId: task.id,
            verifiedQty: Number(task.qty),
            idempotencyKey: `verify-${task.id}`,
          },
        ],
        user?.id,
      );
      message.success('复核成功');
      await refresh();
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }

  async function verifyAll() {
    if (!id || !order?.pickTasks) return;
    const todo = order.pickTasks.filter(
      (t) => t.status === 'PICKED' && !verifiedIds.has(t.id),
    );
    if (!todo.length) {
      message.info('无待复核任务');
      return;
    }
    setLoading(true);
    try {
      await outboundApi.verify(
        id,
        todo.map((t) => ({
          pickTaskId: t.id,
          verifiedQty: Number(t.qty),
          idempotencyKey: `verify-${t.id}`,
        })),
        user?.id,
      );
      message.success('全部复核完成');
      await refresh();
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }

  async function confirmShip() {
    if (!id) return;
    setLoading(true);
    try {
      await outboundApi.confirmShip(id, user?.id);
      message.success('出库完成，库存已扣减');
      await refresh();
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }

  if (!order) return <Card loading />;

  const pickedTasks = order.pickTasks?.filter((t) => t.status === 'PICKED') ?? [];
  const unverified = pickedTasks.filter((t) => !verifiedIds.has(t.id));

  return (
    <Card
      title={`复核 · ${order.orderNo}`}
      extra={
        <Space>
          <Tag>{order.status}</Tag>
          <Link to="/outbound">返回列表</Link>
          <Link to={`/outbound/${order.id}/pick`}>拣货页</Link>
        </Space>
      }
    >
      <Typography.Paragraph type="secondary">
        复核为必做环节 · 复核数量须与拣货数量一致，否则系统拦截
      </Typography.Paragraph>

      {selfPicked ? (
        <Alert
          type="warning"
          showIcon
          message="拣货与复核须为不同人员"
          description="当前账号参与过本单拣货，请更换复核员登录后再复核。"
          style={{ marginBottom: 12 }}
        />
      ) : null}

      <Space style={{ marginBottom: 16 }}>
        <ConfirmButton
          title="一键复核全部"
          loading={loading}
          disabled={selfPicked || !unverified.length || order.status !== 'PICKED'}
          onClick={verifyAll}
        />
        {order.status === 'VERIFIED' && (
          <ShipButton title="确认出库（扣库存）" loading={loading} onClick={confirmShip} />
        )}
      </Space>

      <Table
        size="small"
        rowKey="id"
        dataSource={pickedTasks}
        pagination={false}
        columns={[
          {
            title: '库位',
            render: (_: unknown, r: PickTask) => locationOf(r),
          },
          { title: '拣货量', dataIndex: 'qty' },
          {
            title: '复核',
            render: (_: unknown, r: PickTask) =>
              verifiedIds.has(r.id) ? (
                <Tag color="green">已复核</Tag>
              ) : (
                <Tag color="orange">待复核</Tag>
              ),
          },
          {
            title: '操作',
            render: (_: unknown, r: PickTask) =>
              !verifiedIds.has(r.id) && !selfPicked ? (
                <ConfirmButton
                  size="small"
                  loading={loading}
                  title="确认复核"
                  onClick={() => verifyTask(r)}
                />
              ) : (
                '-'
              ),
          },
        ]}
      />

      {order.verifyRecords && order.verifyRecords.length > 0 && (
        <>
          <Typography.Title level={5} style={{ marginTop: 24 }}>
            复核记录
          </Typography.Title>
          <Table
            size="small"
            rowKey="id"
            dataSource={order.verifyRecords}
            pagination={false}
            columns={[
              {
                title: '任务',
                dataIndex: 'pickTaskId',
                ellipsis: true,
              },
              { title: '复核量', dataIndex: 'verifiedQty' },
              { title: '时间', dataIndex: 'verifiedAt' },
            ]}
          />
        </>
      )}
    </Card>
  );
}
