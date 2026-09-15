import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Drawer,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  message,
} from 'antd';
import { Link } from 'react-router-dom';
import {
  AddButton,
  AllocateButton,
  DashedAddButton,
  PickButton,
  RemoveLineButton,
  ShipButton,
  SubmitButton,
  VerifyActionButton,
  VoidButton,
} from '../../components/ActionIconButtons';
import RelatedDataSelect, { ENTITY_SELECT } from '../../components/RelatedDataSelect';
import SkuOrderLineFields from '../../components/SkuOrderLineFields';
import {
  masterApi,
  type Customer,
  type Owner,
  type Sku,
  type Warehouse,
} from '../master/api';
import { useAuth } from '../../auth/AuthContext';
import { outboundApi, type OutboundOrder, type WmsException } from './api';
import { MaterialLinesTab } from '../procurement';

const STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  ALLOC_PENDING: 'blue',
  SHORTAGE: 'volcano',
  PICK_PENDING: 'cyan',
  PICKING: 'processing',
  PICKED: 'orange',
  VERIFIED: 'purple',
  COMPLETED: 'green',
  CANCELLED: 'red',
};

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

const EXCEPTION_LABEL: Record<string, string> = {
  STOCK_SHORTAGE: '库存不足',
  BATCH_NOT_FOUND: '批次不存在',
  ORDER_DUPLICATE: '订单重复',
  SKU_NOT_FOUND: 'SKU不存在',
  PICK_SHORT: '短拣',
  PICK_OVER: '多拣',
  WRONG_LOCATION: '库位错误',
  WRONG_SKU: 'SKU错误',
  WRONG_BATCH: '批次错误',
  DUPLICATE_PICK: '重复拣货',
  QUALITY_REJECT: '品质异常',
};

export default function OutboundListPage() {
  const { can } = useAuth();
  const [owners, setOwners] = useState<Owner[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [skus, setSkus] = useState<Sku[]>([]);
  const [orders, setOrders] = useState<OutboundOrder[]>([]);
  const [exceptions, setExceptions] = useState<WmsException[]>([]);
  const [ownerId, setOwnerId] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [orderModal, setOrderModal] = useState(false);
  const [materialOrder, setMaterialOrder] = useState<OutboundOrder | null>(null);
  const [orderForm] = Form.useForm();

  const load = useCallback(async (oid?: string) => {
    if (!oid) return;
    setLoading(true);
    try {
      const [o, ex] = await Promise.all([
        outboundApi.listOrders(oid),
        outboundApi.listExceptions(oid, 'OPEN'),
      ]);
      setOrders(o.data);
      setExceptions(ex.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.all([masterApi.listOwners(), masterApi.listWarehouses()])
      .then(([o, w]) => {
        setOwners(o.data);
        setWarehouses(w.data);
        const first = o.data[0]?.id;
        if (first) {
          setOwnerId(first);
          load(first);
          masterApi.listSkus({ ownerId: first }).then((r) => setSkus(r.data));
          masterApi.listCustomers(first).then((r) => setCustomers(r.data));
        }
      })
      .catch((e) => message.error(String(e)));
  }, [load]);

  useEffect(() => {
    if (ownerId) {
      load(ownerId);
      masterApi.listSkus({ ownerId }).then((r) => setSkus(r.data));
      masterApi.listCustomers(ownerId).then((r) => setCustomers(r.data));
    }
  }, [ownerId, load]);

  async function createOrder() {
    const v = await orderForm.validateFields();
    try {
      await outboundApi.createOrder({
        ownerId: ownerId!,
        warehouseId: v.warehouseId,
        customerId: v.customerId,
        customerOrderNo: v.customerOrderNo,
        driverPhone: v.driverPhone,
        driverName: v.driverName,
        lines: v.lines,
      });
      message.success('出库单已创建（初始状态，请发布后推送司机预约）');
      setOrderModal(false);
      orderForm.resetFields();
      load(ownerId);
    } catch (e) {
      message.error(String(e));
    }
  }

  async function orderAction(
    id: string,
    action: 'publish' | 'cancel' | 'allocate' | 'confirmShip',
  ) {
    try {
      if (action === 'publish') {
        const res = await outboundApi.publish(id);
        if (res.notification) {
          message.success(
            `已发布并推送提货预约提醒至 ${(res.notification as { driverPhone?: string }).driverPhone ?? '司机'}`,
          );
        } else {
          message.success('已发布，进入待分配');
        }
      } else if (action === 'cancel') {
        await outboundApi.cancel(id);
        message.success('操作成功');
      } else if (action === 'allocate') {
        const res = await outboundApi.allocate(id);
        if (res.shortage) {
          message.warning(res.warning ?? '部分缺货，已生成异常单');
        } else {
          message.success('库存分配完成');
        }
      } else {
        await outboundApi.confirmShip(id);
        message.success('出库完成，库存已扣减');
      }
      load(ownerId);
    } catch (e) {
      message.error(String(e));
    }
  }

  async function handleException(id: string, result: string) {
    try {
      await outboundApi.handleException(id, {
        handleResult: result,
        handleNote: result === 'SPLIT_ORDER' ? '拆分订单先行出库' : undefined,
      });
      message.success('异常已处理');
      load(ownerId);
    } catch (e) {
      message.error(String(e));
    }
  }

  const columns = [
    { title: '单号', dataIndex: 'orderNo', width: 160 },
    { title: '客户订单号', dataIndex: 'customerOrderNo', width: 140 },
    {
      title: '客户',
      width: 100,
      render: (_: unknown, r: OutboundOrder) =>
        r.customer ? `${r.customer.code}` : '-',
    },
    {
      title: '司机',
      width: 110,
      render: (_: unknown, r: OutboundOrder) => r.driverPhone ?? '-',
    },
    {
      title: '状态',
      width: 90,
      render: (_: unknown, r: OutboundOrder) => (
        <Tag color={STATUS_COLOR[r.status]}>
          {STATUS_LABEL[r.status] ?? r.status}
        </Tag>
      ),
    },
    {
      title: '明细',
      ellipsis: true,
      render: (_: unknown, r: OutboundOrder) =>
        r.lines
          ?.map((l) => `${l.ownerMaterialNo}/${l.batchNo ?? '-'}×${l.orderedQty}`)
          .join('; '),
    },
    {
      title: '操作',
      width: 320,
      render: (_: unknown, r: OutboundOrder) => (
        <Space size={4} wrap>
          <Button size="small" onClick={() => setMaterialOrder(r)}>材料需求</Button>
          {r.status === 'DRAFT' && (
            <>
              <SubmitButton title="发布" onClick={() => orderAction(r.id, 'publish')} />
              <VoidButton title="作废" onClick={() => orderAction(r.id, 'cancel')} />
            </>
          )}
          {r.status === 'ALLOC_PENDING' && (
            <>
              <AllocateButton title="分配" onClick={() => orderAction(r.id, 'allocate')} />
              <VoidButton title="作废" onClick={() => orderAction(r.id, 'cancel')} />
            </>
          )}
          {r.status === 'SHORTAGE' && (
            <>
              <AllocateButton title="重新分配" onClick={() => orderAction(r.id, 'allocate')} />
              <Link to={`/outbound/${r.id}/pick`}>
                <PickButton title="部分拣货" />
              </Link>
            </>
          )}
          {['PICK_PENDING', 'PICKING'].includes(r.status) && (
            <>
              <Link to={`/outbound/${r.id}/pick`}>
                <PickButton title="PC拣货" />
              </Link>
              <Link to={`/pda/pick?orderId=${r.id}`}>
                <PickButton title="PDA" />
              </Link>
            </>
          )}
          {r.status === 'PICKED' && (
            <>
              {can('outbound.verify.execute') && (
                <Link to={`/outbound/${r.id}/verify`}>
                  <VerifyActionButton title="复核" />
                </Link>
              )}
              {can('outbound.ship.confirm') && (
                <ShipButton title="直接出库" onClick={() => orderAction(r.id, 'confirmShip')} />
              )}
            </>
          )}
          {r.status === 'VERIFIED' && can('outbound.ship.confirm') && (
            <ShipButton title="确认出库" onClick={() => orderAction(r.id, 'confirmShip')} />
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title="出库管理（客户订单）"
      extra={
        <Space>
          <Link to="/outbound/query">出库查询</Link>
          <Link to="/warehouse/ops/appointment">司机预约</Link>
          <RelatedDataSelect
            style={{ width: 200 }}
            value={ownerId}
            onChange={setOwnerId}
            items={owners}
            config={ENTITY_SELECT.owner}
          />
        </Space>
      }
    >
      <Tabs
        items={[
          {
            key: 'orders',
            label: '出库单',
            children: (
              <>
                <AddButton
                  title="录入出库订单"
                  style={{ marginBottom: 12 }}
                  onClick={() => setOrderModal(true)}
                />
                <Table
                  rowKey="id"
                  loading={loading}
                  dataSource={orders}
                  columns={columns}
                  pagination={{ pageSize: 10 }}
                />
              </>
            ),
          },
          {
            key: 'exceptions',
            label: `异常台账${exceptions.length ? ` (${exceptions.length})` : ''}`,
            children: (
              <Table
                rowKey="id"
                loading={loading}
                dataSource={exceptions}
                columns={[
                  { title: '单号', dataIndex: 'refNo', width: 140 },
                  {
                    title: '类型',
                    dataIndex: 'exceptionType',
                    width: 100,
                    render: (v: string) => EXCEPTION_LABEL[v] ?? v,
                  },
                  { title: '物料', dataIndex: 'ownerMaterialNo', width: 100 },
                  { title: '描述', dataIndex: 'description', ellipsis: true },
                  {
                    title: '状态',
                    dataIndex: 'handleStatus',
                    width: 80,
                    render: (v: string) => <Tag>{v}</Tag>,
                  },
                  {
                    title: '操作',
                    width: 200,
                    render: (_: unknown, r: WmsException) =>
                      r.handleStatus === 'OPEN' && (
                        <Space>
                          {r.exceptionType === 'STOCK_SHORTAGE' && (
                            <Button
                              size="small"
                              type="primary"
                              onClick={() => handleException(r.id, 'SPLIT_ORDER')}
                            >
                              拆分出库
                            </Button>
                          )}
                          {r.exceptionType === 'BATCH_NOT_FOUND' && (
                            <Button
                              size="small"
                              onClick={() => handleException(r.id, 'CHANGE_BATCH')}
                            >
                              更换批次
                            </Button>
                          )}
                          <Button
                            size="small"
                            onClick={() => handleException(r.id, 'BACKORDER')}
                          >
                            欠拨
                          </Button>
                        </Space>
                      ),
                  },
                ]}
              />
            ),
          },
        ]}
      />

      <Modal
        title="录入出库订单（SKU 从基础数据调取）"
        open={orderModal}
        onOk={createOrder}
        onCancel={() => setOrderModal(false)}
        width={920}
      >
        <Form form={orderForm} layout="vertical">
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="warehouseId"
                label="仓库"
                rules={[{ required: true }]}
              >
                <RelatedDataSelect items={warehouses} config={ENTITY_SELECT.warehouse} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="customerId" label="客户">
                <RelatedDataSelect allowClear items={customers} config={ENTITY_SELECT.customer} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="customerOrderNo" label="客户订单号">
                <Input placeholder="CO20260530001" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="driverPhone" label="司机手机号">
                <Input placeholder="发布后推送提货预约提醒" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="driverName" label="司机姓名">
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Form.List
            name="lines"
            initialValue={[{ orderedQty: 1 }]}
            rules={[
              {
                validator: async (_, lines) => {
                  if (!lines?.length) throw new Error('至少一行明细');
                },
              },
            ]}
          >
            {(fields, { add, remove }) => (
              <>
                {fields.map((field) => (
                  <div key={field.key}>
                    <Row gutter={8} align="middle">
                      <Col span={8}>
                        <Form.Item
                          {...field}
                          name={[field.name, 'skuId']}
                          rules={[{ required: true }]}
                        >
                          <RelatedDataSelect
                            placeholder="SKU"
                            items={skus}
                            config={ENTITY_SELECT.sku}
                            onChange={(skuId) => {
                              const sku = skus.find((s) => s.id === skuId);
                              if (sku) {
                                const lines = orderForm.getFieldValue('lines');
                                lines[field.name].ownerMaterialNo = sku.materialNo;
                                if (!sku.batchManaged) lines[field.name].batchNo = undefined;
                                orderForm.setFieldsValue({ lines });
                              }
                            }}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={5}>
                        <Form.Item
                          {...field}
                          name={[field.name, 'ownerMaterialNo']}
                          rules={[{ required: true }]}
                        >
                          <Input placeholder="货主物料号" />
                        </Form.Item>
                      </Col>
                      <Col span={4}>
                        <Form.Item
                          {...field}
                          name={[field.name, 'orderedQty']}
                          rules={[{ required: true }]}
                        >
                          <InputNumber min={0.000001} style={{ width: '100%' }} />
                        </Form.Item>
                      </Col>
                      <Col span={2}>
                        <RemoveLineButton title="删除明细" onClick={() => remove(field.name)} />
                      </Col>
                    </Row>
                    <Row gutter={8}>
                      <SkuOrderLineFields form={orderForm} field={field} skus={skus} mode="outbound" />
                    </Row>
                  </div>
                ))}
                <DashedAddButton title="添加明细" onClick={() => add({ orderedQty: 1 })} />
              </>
            )}
          </Form.List>
        </Form>
      </Modal>

      <Drawer
        title={materialOrder ? `材料需求 — ${materialOrder.orderNo}` : '材料需求'}
        open={!!materialOrder}
        onClose={() => setMaterialOrder(null)}
        width={720}
        destroyOnClose
      >
        {materialOrder && (
          <MaterialLinesTab refType="OUTBOUND_ORDER" refId={materialOrder.id} />
        )}
      </Drawer>
    </Card>
  );
}
