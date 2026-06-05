import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Col,
  DatePicker,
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
  message,
} from 'antd';
import { Link } from 'react-router-dom';
import {
  AddButton,
  DashedAddButton,
  PutawayActionButton,
  ReceiveActionButton,
  RemoveLineButton,
  StartActionButton,
  SubmitButton,
  VoidButton,
} from '../../components/ActionIconButtons';
import { masterApi, type Owner, type Sku, type Warehouse } from '../master/api';
import {
  inboundApi,
  type InboundAsn,
  type InboundOrder,
  type WmsException,
} from './api';
import { MaterialLinesTab } from '../procurement';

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

export default function InboundListPage() {
  const [owners, setOwners] = useState<Owner[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [asns, setAsns] = useState<InboundAsn[]>([]);
  const [orders, setOrders] = useState<InboundOrder[]>([]);
  const [exceptions, setExceptions] = useState<WmsException[]>([]);
  const [skus, setSkus] = useState<Sku[]>([]);
  const [ownerId, setOwnerId] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [asnModal, setAsnModal] = useState(false);
  const [orderModal, setOrderModal] = useState(false);
  const [asnForm] = Form.useForm();
  const [materialOrder, setMaterialOrder] = useState<InboundOrder | null>(null);
  const [orderForm] = Form.useForm();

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
        }
      })
      .catch((e) => message.error(String(e)));
  }, [load]);

  useEffect(() => {
    if (ownerId) {
      load(ownerId);
      masterApi.listSkus({ ownerId }).then((r) => setSkus(r.data));
    }
  }, [ownerId, load]);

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

  async function createOrder() {
    const v = await orderForm.validateFields();
    try {
      await inboundApi.createOrder({
        ownerId: ownerId!,
        asnId: v.asnId,
        warehouseId: v.warehouseId,
        purchaseOrderNo: v.purchaseOrderNo,
        customerOrderNo: v.customerOrderNo,
        deliveryNoteNo: v.deliveryNoteNo,
        driverPhone: v.driverPhone,
        driverName: v.driverName,
        expectedArrivalDate: v.expectedArrivalDate?.format('YYYY-MM-DD'),
        lines: v.lines,
      });
      message.success('入库单已创建（初始状态，请发布后推送司机预约）');
      setOrderModal(false);
      orderForm.resetFields();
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
      width: 300,
      render: (_: unknown, r: InboundOrder) => (
        <Space size={4} wrap>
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
          {['RECEIVED', 'PUTAWAY'].includes(r.status) && (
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
          <Select
            style={{ width: 200 }}
            value={ownerId}
            onChange={setOwnerId}
            options={owners.map((o) => ({
              value: o.id,
              label: `${o.code} ${o.name}`,
            }))}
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
                  onClick={() => setOrderModal(true)}
                />
                <Table
                  rowKey="id"
                  loading={loading}
                  dataSource={orders}
                  columns={orderColumns}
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
        title="录入客户订单（SKU 从基础数据调取）"
        open={orderModal}
        onOk={createOrder}
        onCancel={() => setOrderModal(false)}
        width={800}
      >
        <Form form={orderForm} layout="vertical">
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="warehouseId" label="仓库" rules={[{ required: true }]}>
                <Select
                  options={warehouses.map((w) => ({
                    value: w.id,
                    label: `${w.code} ${w.name}`,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="purchaseOrderNo" label="PO 采购单号">
                <Input placeholder="PO20260530001" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="deliveryNoteNo" label="送货单 DN">
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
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
            <Col span={8}>
              <Form.Item name="driverName" label="司机姓名">
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="expectedArrivalDate" label="预计到货">
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="asnId" label="关联 ASN（可选）">
                <Select
                  allowClear
                  options={asns.map((a) => ({ value: a.id, label: a.asnNo }))}
                />
              </Form.Item>
            </Col>
          </Row>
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
                  <Row gutter={8} key={field.key} align="middle">
                    <Col span={7}>
                      <Form.Item
                        {...field}
                        name={[field.name, 'skuId']}
                        rules={[{ required: true }]}
                      >
                        <Select
                          placeholder="SKU"
                          showSearch
                          optionFilterProp="label"
                          options={skus.map((s) => ({
                            value: s.id,
                            label: `${s.materialNo} ${s.nameCn}`,
                          }))}
                          onChange={(skuId) => {
                            const sku = skus.find((s) => s.id === skuId);
                            if (sku) {
                              const lines = orderForm.getFieldValue('lines');
                              lines[field.name].ownerMaterialNo = sku.materialNo;
                              lines[field.name].requiresQc =
                                sku.isChemical || sku.isDangerousGoods || sku.expiryManaged;
                              orderForm.setFieldsValue({ lines });
                            }
                          }}
                        />
                      </Form.Item>
                    </Col>
                    <Col span={4}>
                      <Form.Item
                        {...field}
                        name={[field.name, 'ownerMaterialNo']}
                        rules={[{ required: true }]}
                      >
                        <Input placeholder="货主物料号" />
                      </Form.Item>
                    </Col>
                    <Col span={3}>
                      <Form.Item
                        {...field}
                        name={[field.name, 'expectedQty']}
                        rules={[{ required: true }]}
                      >
                        <InputNumber min={0.000001} style={{ width: '100%' }} />
                      </Form.Item>
                    </Col>
                    <Col span={3}>
                      <Form.Item {...field} name={[field.name, 'batchNo']}>
                        <Input placeholder="批次" />
                      </Form.Item>
                    </Col>
                    <Col span={3}>
                      <Form.Item
                        {...field}
                        name={[field.name, 'requiresQc']}
                        valuePropName="checked"
                      >
                        <Switch checkedChildren="质检" unCheckedChildren="免检" />
                      </Form.Item>
                    </Col>
                    <Col span={2}>
                      <RemoveLineButton title="删除" onClick={() => remove(field.name)} />
                    </Col>
                  </Row>
                ))}
                <DashedAddButton title="添加 SKU 明细" onClick={() => add({ expectedQty: 1 })} />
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
    </Card>
  );
}
