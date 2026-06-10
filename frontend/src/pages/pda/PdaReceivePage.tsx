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
import InboundIqcPanel from '../../components/InboundIqcPanel';
import InboundScanReceiveHint from '../../components/InboundScanReceiveHint';
import {
  formatScanReceiveSuccess,
  scanReceiveEaPreview,
  scanReceiveQtyLabel,
  useScanBarcodeResolve,
} from '../../components/inbound-scan-receive';
import { masterApi, type Location } from '../master/api';
import { inboundApi, type InboundOrder } from '../inbound/api';

export default function PdaReceivePage() {
  const [searchParams] = useSearchParams();
  const orderIdParam = searchParams.get('orderId') ?? '';
  const [orders, setOrders] = useState<InboundOrder[]>([]);
  const [order, setOrder] = useState<InboundOrder | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();
  const [lastLabel, setLastLabel] = useState<string>();
  const [hasPendingIqc, setHasPendingIqc] = useState(false);
  const scanQty = Form.useWatch('qty', form) as number | undefined;
  const scanBarcode = Form.useWatch('barcode', form) as string | undefined;
  const barcodeResolve = useScanBarcodeResolve(order?.id, scanBarcode);

  const loadOrder = useCallback(async (id: string) => {
    try {
      const res = await inboundApi.getOrder(id);
      setOrder(res.data);
      if (res.data.status === 'PENDING') {
        await inboundApi.startReceive(id);
        const refreshed = await inboundApi.getOrder(id);
        setOrder(refreshed.data);
      }
    } catch (e) {
      message.error(String(e));
    }
  }, []);

  useEffect(() => {
    masterApi.listOwners().then((r) => {
      const first = r.data[0]?.id;
      if (first) {
        inboundApi.listOrders(first).then((o) => {
          const active = o.data.filter((x) =>
            ['PENDING', 'RECEIVING'].includes(x.status),
          );
          setOrders(active);
        });
      }
    });
    masterApi.listLocations().then((r) => setLocations(r.data));
  }, []);

  useEffect(() => {
    if (orderIdParam) loadOrder(orderIdParam);
  }, [orderIdParam, loadOrder]);

  useEffect(() => {
    if (barcodeResolve?.lineId) {
      form.setFieldValue('lineId', barcodeResolve.lineId);
    }
  }, [barcodeResolve, form]);

  async function printLabel() {
    if (!order) return;
    const v = await form.validateFields(['lineId', 'labelQty']);
    try {
      const res = await inboundApi.printPalletLabel(order.id, {
        lineId: v.lineId,
        qty: v.labelQty,
      });
      setLastLabel(res.data.barcode);
      message.success(`托盘码已生成: ${res.data.barcode}，请打印并贴货`);
      form.setFieldsValue({ barcode: res.data.barcode });
    } catch (e) {
      message.error(String(e));
    }
  }

  async function scanReceive() {
    if (!order) return;
    const v = await form.validateFields();
    const line = order.lines.find((l) => l.id === v.lineId);
    const skuDetail = line ? await masterApi.getSku(line.skuId).catch(() => null) : null;
    if (skuDetail?.data.serialManaged && v.qty !== 1) {
      message.warning('序列号管理 SKU 须逐件扫描，数量已固定为 1');
      form.setFieldValue('qty', 1);
      return;
    }
    setLoading(true);
    try {
      const idempotencyKey = `pda-${order.id}-${v.barcode}-${Date.now()}`;
      const res = await inboundApi.scanReceive(order.id, {
        barcode: v.barcode,
        locationId: v.locationId,
        qty: skuDetail?.data.serialManaged ? 1 : v.qty,
        idempotencyKey,
        goodsStatusCode: 'GOOD',
        isPda: true,
      });
      message.success(formatScanReceiveSuccess(res.packConversion));
      await loadOrder(order.id);
      form.setFieldsValue({ barcode: undefined, qty: 1 });
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }

  const stagingLocations = locations.filter((l) =>
    l.code.includes('RCV') || l.code.includes('STG') || l.code.includes('暂收'),
  );

  const eaPreview = scanReceiveEaPreview(barcodeResolve, scanQty);

  return (
    <Card
      title="PDA 扫码收货"
      extra={
        <Space>
          <Link to="/inbound">入库单</Link>
          <Select
            style={{ width: 280 }}
            placeholder="选择待收货入库单"
            value={order?.id}
            onChange={(id) => loadOrder(id)}
            options={orders.map((o) => ({
              value: o.id,
              label: `${o.orderNo} ${o.purchaseOrderNo ?? ''} [${o.status}]`,
            }))}
          />
        </Space>
      }
    >
      {!order ? (
        <Typography.Text type="secondary">
          请选择待收货入库单，或通过入库单列表进入
        </Typography.Text>
      ) : (
        <>
          <Typography.Paragraph>
            单号: <Tag>{order.orderNo}</Tag>
            PO: {order.purchaseOrderNo ?? '-'} · DN: {order.deliveryNoteNo ?? '-'}
          </Typography.Paragraph>

          <InboundIqcPanel
            orderId={order.id}
            compact
            onUpdated={() => loadOrder(order.id)}
            onPendingChange={setHasPendingIqc}
          />

          <Form form={form} layout="vertical">
            <Form.Item name="lineId" label="明细行（无条码时打印托盘码）">
              <Select
                options={order.lines.map((l) => ({
                  value: l.id,
                  label: `${l.ownerMaterialNo} 预约 ${l.expectedQty} 已收 ${l.receivedQty}`,
                }))}
              />
            </Form.Item>
            <Space>
              <Form.Item name="labelQty" label="托盘数量" initialValue={1}>
                <InputNumber min={0.000001} />
              </Form.Item>
              <Form.Item label=" ">
                <Button onClick={printLabel}>打印托盘码</Button>
              </Form.Item>
            </Space>
            {lastLabel && (
              <Typography.Text type="success">最新托盘码: {lastLabel}</Typography.Text>
            )}

            <Form.Item
              name="barcode"
              label="扫描条码（EA / 箱码 / 托盘码）"
              rules={[{ required: true }]}
              extra="支持 wh_sku_pack 箱条码；按箱扫时数量填箱数"
            >
              <Input placeholder="扫描或输入条码" autoFocus />
            </Form.Item>

            <InboundScanReceiveHint resolve={barcodeResolve} />

            <Form.Item
              name="locationId"
              label="收货库位"
              rules={[{ required: true }]}
              initialValue={stagingLocations[0]?.id ?? locations[0]?.id}
            >
              <Select
                options={(stagingLocations.length ? stagingLocations : locations).map((l) => ({
                  value: l.id,
                  label: l.code,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="qty"
              label={scanReceiveQtyLabel(barcodeResolve)}
              rules={[{ required: true }]}
              initialValue={1}
              extra={
                eaPreview != null && barcodeResolve?.unitCode !== 'EA'
                  ? `折合 ${eaPreview} EA 入库`
                  : undefined
              }
            >
              <InputNumber min={0.000001} style={{ width: '100%' }} />
            </Form.Item>
            <Button
              type="primary"
              loading={loading}
              disabled={hasPendingIqc}
              onClick={scanReceive}
              block
              size="large"
            >
              {hasPendingIqc ? '请先完成 IQC 质检' : '确认收货'}
            </Button>
          </Form>

          <Table
            style={{ marginTop: 16 }}
            size="small"
            rowKey="id"
            dataSource={order.receiveLines ?? []}
            pagination={false}
            columns={[
              { title: '库位', dataIndex: 'locationId', ellipsis: true },
              { title: '数量(EA)', dataIndex: 'qty' },
              { title: '托盘码', dataIndex: 'palletBarcode' },
              { title: '箱码', dataIndex: 'cartonNo' },
              {
                title: '状态',
                dataIndex: 'goodsStatusCode',
                render: (v: string) => <Tag>{v}</Tag>,
              },
            ]}
          />
        </>
      )}
    </Card>
  );
}
