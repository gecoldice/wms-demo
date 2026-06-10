import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Col,
  DatePicker,
  Divider,
  Form,
  Input,
  InputNumber,
  Drawer,
  Modal,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import dayjs from 'dayjs';
import { Link } from 'react-router-dom';
import {
  AddButton,
  DashedAddButton,
  DeleteButton,
  EditButton,
  PutawayActionButton,
  ReceiveActionButton,
  RemoveLineButton,
  StartActionButton,
  SubmitButton,
  VoidButton,
} from '../../components/ActionIconButtons';
import RelatedDataSelect, { ENTITY_SELECT } from '../../components/RelatedDataSelect';
import InboundOrderDetailDrawer from '../../components/InboundOrderDetailDrawer';
import SkuOrderLineFields from '../../components/SkuOrderLineFields';
import { masterApi, type Customer, type Owner, type Sku, type Warehouse } from '../master/api';
import {
  inboundApi,
  type InboundAsn,
  type InboundOrder,
  type WmsException,
} from './api';
import { MaterialLinesTab } from '../procurement';
import {
  canEditOrder,
  canRevertToEdit,
  showPutawayLink,
} from './inbound-order-utils';

const STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  PENDING: 'blue',
  RECEIVING: 'processing',
  RECEIVED: 'cyan',
  PUTAWAY: 'orange',
  COMPLETED: 'green',
  CANCELLED: 'red',
};

const STATUS_LABEL: Record<string, string> = {
  DRAFT: '初始',
  PENDING: '待收货',
  RECEIVING: '收货中',
  RECEIVED: '已收货',
  PUTAWAY: '上架中',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
};

const EXCEPTION_LABEL: Record<string, string> = {
  NO_PO: '无PO送货',
  DN_DUPLICATE: 'DN重复',
  OVER_RECEIVE: '超收',
  SHORT_RECEIVE: '短收',
  SKU_MISMATCH: '料号不符',
  BATCH_MISSING: '批次缺失',
  BARCODE_INVALID: '条码异常',
};

function parseSerialNumbers(text?: string): string[] | undefined {
  if (!text?.trim()) return undefined;
  const items = text
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length ? items : undefined;
}

function fillOrderForm(
  order: InboundOrder,
  orderForm: ReturnType<typeof Form.useForm>[0],
  skus: Sku[],
) {
  orderForm.setFieldsValue({
    customerId: order.customerId,
    warehouseId: order.warehouseId,
    purchaseOrderNo: order.purchaseOrderNo,
    deliveryNoteNo: order.deliveryNoteNo,
    customerOrderNo: order.customerOrderNo,
    driverPhone: order.driverPhone,
    driverName: order.driverName,
    licensePlate: order.licensePlate,
    expectedArrivalDate: order.expectedArrivalDate ? dayjs(order.expectedArrivalDate) : undefined,
    asnId: order.asnId,
    lines: order.lines.map((l) => mapLineToForm(l, skus)),
  });
}

function mapLineToForm(l: InboundOrder['lines'][0], skus: Sku[]) {
  const sku = skus.find((s) => s.id === l.skuId);
  const serials = (l as { serialNumbers?: string[] }).serialNumbers;
  return {
    skuId: l.skuId,
    ownerMaterialNo: l.ownerMaterialNo,
    expectedQty: Number(l.expectedQty),
    batchNo: l.batchNo,
    requiresQc: sku ? sku.isChemical || sku.isDangerousGoods || sku.expiryManaged : false,
    productionDate: (l as { productionDate?: string }).productionDate
      ? dayjs((l as { productionDate?: string }).productionDate)
      : undefined,
    expiryDate: (l as { expiryDate?: string }).expiryDate
      ? dayjs((l as { expiryDate?: string }).expiryDate)
      : undefined,
    serialNumbersText: serials?.join('\n'),
  };
}

export default function InboundListPage() {
  const [owners, setOwners] = useState<Owner[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [asns, setAsns] = useState<InboundAsn[]>([]);
  const [orders, setOrders] = useState<InboundOrder[]>([]);
  const [exceptions, setExceptions] = useState<WmsException[]>([]);
  const [skus, setSkus] = useState<Sku[]>([]);
  const [ownerId, setOwnerId] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [asnModal, setAsnModal] = useState(false);
  const [orderModal, setOrderModal] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [asnForm] = Form.useForm();
  const [materialOrder, setMaterialOrder] = useState<InboundOrder | null>(null);
  const [viewingOrderId, setViewingOrderId] = useState<string | null>(null);
  const [viewingOrderNo, setViewingOrderNo] = useState<string>();
  const [orderForm] = Form.useForm();
  const formCustomerId = Form.useWatch('customerId', orderForm) as string | undefined;

  const load = useCallback(async (oid?: string) => {
    if (!oid) return;
    setLoading(true);
    try {
      const [a, o, ex] = await Promise.all([
        inboundApi.listAsn(oid),
        inboundApi.listOrders(oid),
        inboundApi.listExceptions(oid, 'OPEN'),
      ]);
      setAsns(a.data);
      setOrders(o.data);
      setExceptions(ex.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSkus = useCallback(
    async (oid?: string, customerId?: string) => {
      if (!oid) return;
      const params: { ownerId: string; customerId?: string } = { ownerId: oid };
      if (customerId) params.customerId = customerId;
      const r = await masterApi.listSkus(params);
      setSkus(r.data);
    },
    [],
  );

  useEffect(() => {
    Promise.all([masterApi.listOwners(), masterApi.listWarehouses()])
      .then(([o, w]) => {
        setOwners(o.data);
        setWarehouses(w.data);
        const first = o.data[0]?.id;
        if (first) {
          setOwnerId(first);
          load(first);
          loadSkus(first);
          masterApi.listCustomers(first).then((r) => setCustomers(r.data));
        }
      })
      .catch((e) => message.error(String(e)));
  }, [load, loadSkus]);

  useEffect(() => {
    if (ownerId) {
      load(ownerId);
      loadSkus(ownerId, formCustomerId);
      masterApi.listCustomers(ownerId).then((r) => setCustomers(r.data));
    }
  }, [ownerId, load, loadSkus, formCustomerId]);

  function openCreateModal() {
    setEditingOrderId(null);
    orderForm.resetFields();
    orderForm.setFieldsValue({ lines: [{ expectedQty: 1 }] });
    setOrderModal(true);
  }

  function openViewOrder(order: InboundOrder) {
    setViewingOrderId(order.id);
    setViewingOrderNo(order.orderNo);
  }

  async function openEditModal(order: InboundOrder) {
    if (order.status === 'DRAFT') {
      setEditingOrderId(order.id);
      fillOrderForm(order, orderForm, skus);
      setOrderModal(true);
      return;
    }
    if (!canRevertToEdit(order)) {
      openViewOrder(order);
      return;
    }
    try {
      const res = await inboundApi.revertToDraft(order.id);
      message.success('已退回初始状态');
      setEditingOrderId(res.data.id);
      fillOrderForm(res.data, orderForm, skus);
      setOrderModal(true);
      load(ownerId);
    } catch (e) {
      message.error(String(e));
    }
  }

  async function saveOrder() {
    const v = await orderForm.validateFields();
    const payload = {
      asnId: v.asnId,
      warehouseId: v.warehouseId,
      customerId: v.customerId,
      purchaseOrderNo: v.purchaseOrderNo,
      customerOrderNo: v.customerOrderNo,
      deliveryNoteNo: v.deliveryNoteNo,
      driverPhone: v.driverPhone,
      driverName: v.driverName,
      licensePlate: v.licensePlate,
      expectedArrivalDate: v.expectedArrivalDate?.format('YYYY-MM-DD'),
      lines: (v.lines ?? []).map((l: Record<string, unknown>) => ({
        skuId: l.skuId,
        ownerMaterialNo: l.ownerMaterialNo,
        expectedQty: l.expectedQty,
        batchNo: l.batchNo,
        requiresQc: l.requiresQc,
        productionDate: (l.productionDate as { format?: (f: string) => string })?.format?.('YYYY-MM-DD'),
        expiryDate: (l.expiryDate as { format?: (f: string) => string })?.format?.('YYYY-MM-DD'),
        serialNumbers: parseSerialNumbers(l.serialNumbersText as string | undefined),
      })),
    };
    try {
      if (editingOrderId) {
        await inboundApi.updateOrder(editingOrderId, payload);
        message.success('入库单已更新');
      } else {
        await inboundApi.createOrder({ ...payload, ownerId: ownerId! });
        message.success('入库单已创建（初始状态，请发布后推送司机预约）');
      }
      setOrderModal(false);
      setEditingOrderId(null);
      orderForm.resetFields();
      load(ownerId);
    } catch (e) {
      message.error(String(e));
    }
  }

  async function deleteOrder(id: string) {
    Modal.confirm({
      title: '确认删除该入库单？',
      content: '仅初始状态且无收货记录的单据可删除',
      okType: 'danger',
      onOk: async () => {
        try {
          await inboundApi.deleteOrder(id);
          message.success('已删除');
          load(ownerId);
        } catch (e) {
          message.error(String(e));
        }
      },
    });
  }

  async function createAsn() {
    const v = await asnForm.validateFields();
    try {
      await inboundApi.createAsn({ ...v, ownerId });
      message.success('ASN 已创建');
      setAsnModal(false);
      asnForm.resetFields();
      load(ownerId);
    } catch (e) {
      message.error(String(e));
    }
  }

  async function orderAction(
    id: string,
    action: 'publish' | 'cancel' | 'startReceive',
  ) {
    try {
      if (action === 'publish') {
        const res = await inboundApi.publish(id);
        if (res.notification) {
          message.success(
            `已发布并推送预约提醒至 ${(res.notification as { driverPhone?: string }).driverPhone ?? '司机'}`,
          );
        } else {
          message.success('已发布，进入待收货');
        }
      } else if (action === 'cancel') await inboundApi.cancel(id);
      else await inboundApi.startReceive(id);
      if (action !== 'publish') message.success('操作成功');
      load(ownerId);
    } catch (e) {
      message.error(String(e));
    }
  }

  async function handleException(id: string, result: string) {
    try {
      await inboundApi.handleException(id, {
        handleResult: result,
        handleNote: result === 'SPECIAL_RECEIVE' ? '特采收货审批通过' : undefined,
      });
      message.success('异常已处理');
      load(ownerId);
    } catch (e) {
      message.error(String(e));
    }
  }

  const orderColumns = [
    { title: '单号', dataIndex: 'orderNo', width: 150 },
    {
      title: '客户',
      width: 100,
      render: (_: unknown, r: InboundOrder) => r.customer?.name ?? '-',
    },
    { title: 'PO', dataIndex: 'purchaseOrderNo', width: 120, render: (v: string) => v || '-' },
    { title: 'DN', dataIndex: 'deliveryNoteNo', width: 100, render: (v: string) => v || '-' },
    { title: '司机手机', dataIndex: 'driverPhone', width: 110, render: (v: string) => v || '-' },
    {
      title: '状态',
      width: 90,
      render: (_: unknown, r: InboundOrder) => (
        <Tag color={STATUS_COLOR[r.status]}>
          {STATUS_LABEL[r.status] ?? r.status}
        </Tag>
      ),
    },
    {
      title: '明细',
      ellipsis: true,
      render: (_: unknown, r: InboundOrder) =>
        r.lines?.map((l) => `${l.ownerMaterialNo}×${l.expectedQty}`).join('; '),
    },
    {
      title: '操作',
      width: 360,
      render: (_: unknown, r: InboundOrder) => (
        <Space size={4} wrap>
          <Button size="small" onClick={() => openViewOrder(r)}>查看</Button>
          {r.status === 'DRAFT' && (
            <>
              <EditButton title="编辑" onClick={() => openEditModal(r)} />
              <DeleteButton title="删除" onClick={() => deleteOrder(r.id)} />
            </>
          )}
          {canRevertToEdit(r) && (
            <EditButton title="退回编辑" onClick={() => openEditModal(r)} />
          )}
          <Button size="small" onClick={() => setMaterialOrder(r)}>材料需求</Button>
          {r.status === 'DRAFT' && (
            <>
              <SubmitButton title="发布" onClick={() => orderAction(r.id, 'publish')} />
              <VoidButton title="作废" onClick={() => orderAction(r.id, 'cancel')} />
            </>
          )}
          {r.status === 'PENDING' && (
            <>
              <StartActionButton title="开始收货" onClick={() => orderAction(r.id, 'startReceive')} />
              <VoidButton title="作废" onClick={() => orderAction(r.id, 'cancel')} />
            </>
          )}
          {['RECEIVING', 'PENDING'].includes(r.status) && (
            <>
              <Link to={`/inbound/${r.id}/receive`}>
                <ReceiveActionButton title="PC收货" />
              </Link>
              <Link to={`/pda/receive?orderId=${r.id}`}>
                <ReceiveActionButton title="PDA" />
              </Link>
            </>
          )}
          {['RECEIVED', 'PUTAWAY', 'COMPLETED'].includes(r.status) && (
            <Link to={`/inbound/${r.id}/receive`}>
              <ReceiveActionButton title="收货详情" />
            </Link>
          )}
          {showPutawayLink(r) && (
            <Link to={`/putaway?orderId=${r.id}`}>
              <PutawayActionButton title="上架" />
            </Link>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title="入库管理（PO 订单）"
      extra={
        <Space>
          <Link to="/putaway">上架任务</Link>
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
            label: '入库单',
            children: (
              <>
                <AddButton
                  title="录入客户订单（PO）"
                  style={{ marginBottom: 12 }}
                  onClick={openCreateModal}
                />
                <Table
                  rowKey="id"
                  loading={loading}
                  dataSource={orders}
                  columns={orderColumns}
                  pagination={{ pageSize: 10 }}
                  onRow={(record) => ({
                    onDoubleClick: () => {
                      if (canEditOrder(record)) openEditModal(record);
                      else openViewOrder(record);
                    },
                  })}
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
                  { title: '描述', dataIndex: 'description', ellipsis: true },
                  {
                    title: '状态',
                    dataIndex: 'handleStatus',
                    width: 80,
                    render: (v: string) => <Tag>{v}</Tag>,
                  },
                  {
                    title: '操作',
                    width: 180,
                    render: (_: unknown, r: WmsException) =>
                      r.handleStatus === 'OPEN' && (
                        <Space>
                          {r.exceptionType === 'NO_PO' && (
                            <Button
                              size="small"
                              type="primary"
                              onClick={() => handleException(r.id, 'SPECIAL_RECEIVE')}
                            >
                              特采审批
                            </Button>
                          )}
                          {r.exceptionType === 'OVER_RECEIVE' && (
                            <Button
                              size="small"
                              onClick={() => handleException(r.id, 'ADJUST_PO')}
                            >
                              调整PO
                            </Button>
                          )}
                          <Button
                            size="small"
                            danger
                            onClick={() => handleException(r.id, 'REJECT')}
                          >
                            拒收
                          </Button>
                        </Space>
                      ),
                  },
                ]}
              />
            ),
          },
          {
            key: 'asn',
            label: 'ASN',
            children: (
              <>
                <AddButton title="新建 ASN" style={{ marginBottom: 12 }} onClick={() => setAsnModal(true)} />
                <Table
                  rowKey="id"
                  loading={loading}
                  dataSource={asns}
                  columns={[
                    { title: 'ASN 号', dataIndex: 'asnNo' },
                    { title: '采购单', dataIndex: 'purchaseOrderNo' },
                    { title: '工厂', dataIndex: 'factoryCode' },
                    { title: '状态', dataIndex: 'status' },
                  ]}
                />
              </>
            ),
          },
        ]}
      />

      <Modal title="新建 ASN" open={asnModal} onOk={createAsn} onCancel={() => setAsnModal(false)}>
        <Form form={asnForm} layout="vertical">
          <Form.Item name="asnNo" label="ASN 号" rules={[{ required: true }]}>
            <Input placeholder="ASN20260530001" />
          </Form.Item>
          <Form.Item name="purchaseOrderNo" label="采购单号">
            <Input />
          </Form.Item>
          <Form.Item name="factoryCode" label="工厂编码">
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={editingOrderId ? '编辑客户订单' : '录入客户订单（SKU 从基础数据调取）'}
        open={orderModal}
        onOk={saveOrder}
        onCancel={() => {
          setOrderModal(false);
          setEditingOrderId(null);
        }}
        width={1080}
        destroyOnClose
      >
        <Form form={orderForm} layout="vertical">
          <Typography.Title level={5} style={{ marginTop: 0 }}>订单信息</Typography.Title>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="customerId" label="客户" rules={[{ required: true, message: '请选择客户' }]}>
                <RelatedDataSelect
                  items={customers}
                  config={ENTITY_SELECT.customer}
                  placeholder="选择客户"
                  onChange={() => {
                    const lines = orderForm.getFieldValue('lines') ?? [];
                    orderForm.setFieldsValue({
                      lines: lines.map((l: Record<string, unknown>) => ({
                        ...l,
                        skuId: undefined,
                        ownerMaterialNo: undefined,
                      })),
                    });
                  }}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="warehouseId" label="仓库" rules={[{ required: true }]}>
                <RelatedDataSelect items={warehouses} config={ENTITY_SELECT.warehouse} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="purchaseOrderNo" label="PO 采购单号">
                <Input placeholder="PO20260530001" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="deliveryNoteNo" label="送货单 DN">
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="customerOrderNo" label="客户订单号">
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="driverPhone" label="司机手机号">
                <Input placeholder="发布后推送预约提醒" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="driverName" label="司机姓名">
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="licensePlate" label="车牌号">
                <Input placeholder="沪A12345" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="expectedArrivalDate" label="预计到货时间">
                <DatePicker style={{ width: '100%' }} showTime={{ format: 'HH:mm' }} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="asnId" label="关联 ASN（可选）">
                <Select
                  allowClear
                  options={asns.map((a) => ({ value: a.id, label: a.asnNo }))}
                />
              </Form.Item>
            </Col>
          </Row>

          <Divider />

          <Typography.Title level={5}>货位明细</Typography.Title>
          {!formCustomerId && (
            <Typography.Text type="warning" style={{ display: 'block', marginBottom: 8 }}>
              请先选择客户，下方 SKU 列表将仅显示该客户关联的 SKU
            </Typography.Text>
          )}
          <Form.List
            name="lines"
            initialValue={[{ expectedQty: 1 }]}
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
                  <div key={field.key} style={{ marginBottom: 16, padding: 12, background: '#fafafa', borderRadius: 8 }}>
                    <Row gutter={8} align="middle">
                      <Col span={7}>
                        <Form.Item
                          {...field}
                          name={[field.name, 'skuId']}
                          label="SKU No."
                          rules={[{ required: true }]}
                        >
                          <RelatedDataSelect
                            placeholder={formCustomerId ? '选择 SKU' : '请先选客户'}
                            disabled={!formCustomerId}
                            items={skus}
                            config={{
                              ...ENTITY_SELECT.sku,
                              labelFn: (s) => `${s.materialNo} ${s.nameCn}`,
                            }}
                            onChange={(skuId) => {
                              const sku = skus.find((s) => s.id === skuId);
                              if (sku) {
                                const lines = orderForm.getFieldValue('lines');
                                lines[field.name].ownerMaterialNo = sku.materialNo;
                                lines[field.name].requiresQc =
                                  sku.isChemical || sku.isDangerousGoods || sku.expiryManaged;
                                if (!sku.batchManaged) lines[field.name].batchNo = undefined;
                                orderForm.setFieldsValue({ lines });
                              }
                            }}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={4}>
                        <Form.Item
                          {...field}
                          name={[field.name, 'expectedQty']}
                          label="数量"
                          rules={[{ required: true }]}
                        >
                          <InputNumber min={0.000001} style={{ width: '100%' }} />
                        </Form.Item>
                      </Col>
                      <Col span={3}>
                        <Form.Item
                          {...field}
                          name={[field.name, 'requiresQc']}
                          label="质检"
                          valuePropName="checked"
                        >
                          <Switch checkedChildren="质检" unCheckedChildren="免检" />
                        </Form.Item>
                      </Col>
                      <Col span={2}>
                        <Form.Item label=" ">
                          <RemoveLineButton title="删除" onClick={() => remove(field.name)} />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Form.Item {...field} name={[field.name, 'ownerMaterialNo']} hidden>
                      <Input />
                    </Form.Item>
                    <Row gutter={8}>
                      <SkuOrderLineFields form={orderForm} field={field} skus={skus} mode="inbound" />
                    </Row>
                  </div>
                ))}
                <DashedAddButton
                  title="添加 SKU 明细"
                  disabled={!formCustomerId}
                  onClick={() => add({ expectedQty: 1 })}
                />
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
          <MaterialLinesTab refType="INBOUND_ORDER" refId={materialOrder.id} />
        )}
      </Drawer>

      <InboundOrderDetailDrawer
        orderId={viewingOrderId}
        orderNo={viewingOrderNo}
        onClose={() => {
          setViewingOrderId(null);
          setViewingOrderNo(undefined);
        }}
      />
    </Card>
  );
}
