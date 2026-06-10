import { useEffect, useState } from 'react';
import {
  Descriptions,
  Drawer,
  Spin,
  Table,
  Tag,
  Typography,
} from 'antd';
import { Link } from 'react-router-dom';
import { inboundApi, type InboundOrder } from '../pages/inbound/api';

const STATUS_LABEL: Record<string, string> = {
  DRAFT: '初始',
  PENDING: '待收货',
  RECEIVING: '收货中',
  RECEIVED: '已收货',
  PUTAWAY: '上架中',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
};

interface Props {
  orderId: string | null;
  orderNo?: string;
  onClose: () => void;
}

export default function InboundOrderDetailDrawer({ orderId, orderNo, onClose }: Props) {
  const [order, setOrder] = useState<InboundOrder | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!orderId) {
      setOrder(null);
      return;
    }
    setLoading(true);
    inboundApi
      .getOrder(orderId)
      .then((r) => setOrder(r.data))
      .catch(() => setOrder(null))
      .finally(() => setLoading(false));
  }, [orderId]);

  return (
    <Drawer
      title={order ? `入库单详情 · ${order.orderNo}` : `入库单详情 · ${orderNo ?? ''}`}
      open={!!orderId}
      onClose={onClose}
      width={720}
      destroyOnClose
    >
      {loading ? (
        <Spin />
      ) : !order ? (
        <Typography.Text type="secondary">无法加载单据</Typography.Text>
      ) : (
        <div className="drawer-scroll-body">
          <Descriptions column={2} size="small" bordered style={{ marginBottom: 16 }}>
            <Descriptions.Item label="单号">{order.orderNo}</Descriptions.Item>
            <Descriptions.Item label="状态">
              <Tag>{STATUS_LABEL[order.status] ?? order.status}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="客户">{order.customer?.name ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="PO">{order.purchaseOrderNo ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="DN">{order.deliveryNoteNo ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="客户订单号">{order.customerOrderNo ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="司机">{order.driverName ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="手机">{order.driverPhone ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="车牌">{order.licensePlate ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="预计到货">{order.expectedArrivalDate ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="ASN" span={2}>
              {order.asn?.asnNo ?? '—'}
            </Descriptions.Item>
          </Descriptions>

          <Typography.Title level={5}>明细行</Typography.Title>
          <Table
            size="small"
            rowKey="id"
            pagination={false}
            style={{ marginBottom: 16 }}
            dataSource={order.lines}
            scroll={{ x: true }}
            columns={[
              { title: '物料号', dataIndex: 'ownerMaterialNo', width: 110 },
              { title: '批号', dataIndex: 'batchNo', width: 90, render: (v) => v ?? '—' },
              { title: '预约', dataIndex: 'expectedQty', width: 80 },
              { title: '已收', dataIndex: 'receivedQty', width: 80 },
            ]}
          />

          {order.receiveLines && order.receiveLines.length > 0 && (
            <>
              <Typography.Title level={5}>收货记录</Typography.Title>
              <Table
                size="small"
                rowKey="id"
                pagination={false}
                style={{ marginBottom: 16 }}
                dataSource={order.receiveLines}
                scroll={{ x: true }}
                columns={[
                  { title: '数量(EA)', dataIndex: 'qty', width: 90 },
                  { title: '状态', dataIndex: 'goodsStatusCode', width: 100 },
                  { title: '托盘码', dataIndex: 'palletBarcode', ellipsis: true },
                  { title: '箱码', dataIndex: 'cartonNo', ellipsis: true },
                  { title: '库位', dataIndex: 'locationId', ellipsis: true },
                ]}
              />
            </>
          )}

          {order.putawayTasks && order.putawayTasks.length > 0 && (
            <>
              <Typography.Title level={5}>上架任务</Typography.Title>
              <Table
                size="small"
                rowKey="id"
                pagination={false}
                style={{ marginBottom: 16 }}
                dataSource={order.putawayTasks}
                scroll={{ x: true }}
                columns={[
                  { title: '数量', dataIndex: 'qty', width: 80 },
                  {
                    title: '状态',
                    dataIndex: 'status',
                    width: 90,
                    render: (v: string) => (
                      <Tag color={v === 'CONFIRMED' ? 'green' : 'blue'}>
                        {v === 'CONFIRMED' ? '已上架' : '待上架'}
                      </Tag>
                    ),
                  },
                  {
                    title: '源库位',
                    dataIndex: 'fromLocationId',
                    ellipsis: true,
                    render: (v: string) => v?.slice(0, 8) ?? '—',
                  },
                  {
                    title: '目标库位',
                    dataIndex: 'toLocationId',
                    ellipsis: true,
                    render: (v: string) => v?.slice(0, 8) ?? '—',
                  },
                ]}
              />
            </>
          )}

          <Link to={`/inbound/${order.id}/receive`}>打开收货页</Link>
        </div>
      )}
    </Drawer>
  );
}
