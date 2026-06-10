import { useEffect, useState } from 'react';
import {
  Alert,
  Card,
  Collapse,
  Form,
  Input,
  InputNumber,
  AutoComplete,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import { Link, useParams } from 'react-router-dom';
import { ReceiveConfirmButton } from '../../components/ActionIconButtons';
import InboundIqcPanel from '../../components/InboundIqcPanel';
import InboundPutawayPanel from '../../components/InboundPutawayPanel';
import InboundScanReceiveHint from '../../components/InboundScanReceiveHint';
import {
  formatScanReceiveSuccess,
  scanReceiveEaPreview,
  scanReceiveQtyLabel,
  useScanBarcodeResolve,
} from '../../components/inbound-scan-receive';
import RelatedDataSelect, { ENTITY_SELECT } from '../../components/RelatedDataSelect';
import { masterApi, type DictItem, type Location } from '../master/api';
import { compactLocationCode, resolveLocationByInput } from '../master/warehouse-location-utils';
import { inboundApi, type InboundOrder } from './api';
import { isReceiveActive } from './inbound-order-utils';

export default function ReceivePage() {
  const { id } = useParams<{ id: string }>();
  const [form] = Form.useForm();
  const [order, setOrder] = useState<InboundOrder | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [goodsStatuses, setGoodsStatuses] = useState<DictItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'scan' | 'manual'>('scan');
  const [hasPendingIqc, setHasPendingIqc] = useState(false);
  const [pageTab, setPageTab] = useState('receive');
  const scanBarcode = Form.useWatch('barcode', form) as string | undefined;
  const scanQty = Form.useWatch('qty', form) as number | undefined;
  const barcodeResolve = useScanBarcodeResolve(id, scanBarcode);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      inboundApi.getOrder(id),
      masterApi.listLocations(),
      masterApi.listDict('goods-status'),
    ])
      .then(([o, loc, gs]) => {
        setOrder(o.data);
        setLocations(loc.data);
        setGoodsStatuses(gs.data);
        if (o.data.status === 'PENDING') {
          message.info('请先「开始收货」再录入收货行');
        }
        if (!isReceiveActive(o.data)) {
          setPageTab(o.data.receiveLines?.length ? 'records' : 'receive');
        }
        form.setFieldsValue({ goodsStatusCode: 'GOOD' });
      })
      .catch((e) => message.error(String(e)));
  }, [id, form]);

  useEffect(() => {
    if (barcodeResolve?.lineId) {
      form.setFieldValue('lineId', barcodeResolve.lineId);
    }
  }, [barcodeResolve, form]);

  async function refreshOrder() {
    if (!id) return;
    const refreshed = await inboundApi.getOrder(id);
    setOrder(refreshed.data);
    if (!isReceiveActive(refreshed.data) && refreshed.data.status === 'COMPLETED') {
      setPageTab('records');
    }
  }

  async function submitScanReceive() {
    if (!id || !order) return;
    const v = await form.validateFields([
      'barcode',
      'locationCode',
      'qty',
      'goodsStatusCode',
      'idempotencyKey',
    ]);
    const location = resolveLocationByInput(locations, v.locationCode);
    if (!location) {
      message.error('库位不存在，请检查编码（支持 1A010101 或 1A-01-01-01）');
      return;
    }
    setLoading(true);
    try {
      if (order.status === 'PENDING') {
        await inboundApi.startReceive(id);
      }
      const idempotencyKey =
        v.idempotencyKey || `scan-${id}-${v.barcode}-${Date.now()}`;
      const res = await inboundApi.scanReceive(id, {
        barcode: v.barcode.trim(),
        locationId: location.id,
        qty: v.qty,
        idempotencyKey,
        goodsStatusCode: v.goodsStatusCode ?? 'GOOD',
      });
      message.success(formatScanReceiveSuccess(res.packConversion));
      await refreshOrder();
      form.setFieldsValue({ barcode: undefined, qty: 1, idempotencyKey: undefined });
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }

  async function submitManualReceive() {
    if (!id || !order) return;
    const v = await form.validateFields();
    const location = resolveLocationByInput(locations, v.locationCode);
    if (!location) {
      message.error('库位不存在，请检查编码（支持 1A010101 或 1A-01-01-01）');
      return;
    }
    setLoading(true);
    try {
      if (order.status === 'PENDING') {
        await inboundApi.startReceive(id);
      }
      const idempotencyKey =
        v.idempotencyKey || `rcv-${id}-${v.lineId}-${Date.now()}`;
      await inboundApi.receive(id, [
        {
          lineId: v.lineId,
          locationId: location.id,
          qty: v.qty,
          idempotencyKey,
          goodsStatusCode: v.goodsStatusCode ?? 'GOOD',
          palletBarcode: v.palletBarcode,
          cartonNo: v.cartonNo,
        },
      ]);
      message.success('收货成功');
      await refreshOrder();
      form.setFieldsValue({ qty: undefined, idempotencyKey: undefined });
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }

  if (!order) return <Card loading className="page-scroll-card" />;

  const locationField = (
    <Form.Item name="locationCode" label="收货库位" rules={[{ required: true, message: '请输入库位编码' }]}>
      <AutoComplete
        options={locations.map((l) => ({
          value: compactLocationCode(l.code),
          label: l.code,
        }))}
        placeholder="如 1A010101（可无横杠）"
        filterOption={(input, option) =>
          resolveLocationByInput(
            [{ id: 'x', code: String(option?.label ?? option?.value ?? '') }],
            input,
          ) !== undefined
        }
      />
    </Form.Item>
  );

  const goodsStatusField = (
    <Form.Item name="goodsStatusCode" label="货物状态" initialValue="GOOD" rules={[{ required: true }]}>
      <RelatedDataSelect
        items={goodsStatuses}
        config={{
          ...ENTITY_SELECT.dict,
          labelFn: (g) => String(g.name ?? g.code ?? ''),
        }}
      />
    </Form.Item>
  );

  const idempotencyField = (
    <Form.Item name="idempotencyKey" label="幂等键" extra="同一键重复提交不会重复入账">
      <Input placeholder="留空则自动生成" />
    </Form.Item>
  );

  const eaPreview = scanReceiveEaPreview(barcodeResolve, scanQty);
  const receiveActive = isReceiveActive(order);
  const canReceive = receiveActive && !hasPendingIqc;
  const showPutaway =
    ['RECEIVED', 'PUTAWAY', 'COMPLETED'].includes(order.status) &&
    (order.receiveLines?.length ?? 0) > 0;

  const linesTable = (
    <Table
      size="small"
      rowKey="id"
      dataSource={order.lines}
      pagination={false}
      scroll={{ x: 'max-content' }}
      columns={[
        { title: '物料号', dataIndex: 'ownerMaterialNo', width: 110 },
        { title: '批号', dataIndex: 'batchNo', width: 90, render: (v: string) => v ?? '—' },
        { title: '预约', dataIndex: 'expectedQty', width: 80 },
        { title: '已收', dataIndex: 'receivedQty', width: 80 },
      ]}
    />
  );

  const receiveRecordsTable = order.receiveLines && order.receiveLines.length > 0 ? (
    <Table
      size="small"
      rowKey="id"
      dataSource={order.receiveLines}
      pagination={false}
      scroll={{ x: 'max-content' }}
      columns={[
        { title: '数量(EA)', dataIndex: 'qty', width: 90 },
        { title: '状态', dataIndex: 'goodsStatusCode', width: 100 },
        { title: '托盘码', dataIndex: 'palletBarcode', ellipsis: true },
        { title: '箱码', dataIndex: 'cartonNo', ellipsis: true },
        { title: '库位', dataIndex: 'locationId', ellipsis: true },
      ]}
    />
  ) : (
    <Typography.Text type="secondary">暂无收货记录</Typography.Text>
  );

  const receiveForm = (
    <Form form={form} layout="vertical">
      {!canReceive && hasPendingIqc && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message="收货已暂停：请先完成 IQC 质检并判定为「合格」。"
        />
      )}
      <Tabs
        activeKey={mode}
        onChange={(k) => setMode(k as 'scan' | 'manual')}
        items={[
          {
            key: 'scan',
            label: '扫码收货',
            children: (
              <>
                <Form.Item
                  name="barcode"
                  label="扫描条码（EA / 箱码 / 托盘码）"
                  rules={[{ required: mode === 'scan', message: '请输入或扫描条码' }]}
                >
                  <Input placeholder="扫描或输入条码" autoFocus={mode === 'scan'} />
                </Form.Item>
                <InboundScanReceiveHint resolve={barcodeResolve} />
                {locationField}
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
                {goodsStatusField}
                {idempotencyField}
                <ReceiveConfirmButton
                  title="确认扫码收货"
                  loading={loading}
                  disabled={!canReceive}
                  onClick={submitScanReceive}
                />
              </>
            ),
          },
          {
            key: 'manual',
            label: '按明细收货',
            children: (
              <>
                <Form.Item name="lineId" label="收货明细行" rules={[{ required: mode === 'manual' }]}>
                  <Select
                    options={order.lines.map((l) => ({
                      value: l.id,
                      label: `${l.ownerMaterialNo} 批${l.batchNo ?? '-'} (余${Number(l.expectedQty) - Number(l.receivedQty)})`,
                    }))}
                  />
                </Form.Item>
                {locationField}
                <Form.Item name="qty" label="实收数量（EA）" rules={[{ required: true }]}>
                  <InputNumber min={0.000001} style={{ width: '100%' }} />
                </Form.Item>
                {goodsStatusField}
                <Form.Item name="palletBarcode" label="托盘条码">
                  <Input />
                </Form.Item>
                <Form.Item name="cartonNo" label="箱号">
                  <Input />
                </Form.Item>
                {idempotencyField}
                <ReceiveConfirmButton
                  title="确认收货"
                  loading={loading}
                  disabled={!canReceive}
                  onClick={submitManualReceive}
                />
              </>
            ),
          },
        ]}
      />
    </Form>
  );

  return (
    <Card
      className="page-scroll-card"
      title={`收货 · ${order.orderNo}`}
      extra={
        <Space wrap>
          <Tag>{order.status}</Tag>
          <Link to="/inbound">返回列表</Link>
          <Link to={`/pda/receive?orderId=${order.id}`}>PDA 收货</Link>
        </Space>
      }
    >
      <div className="page-scroll-body">
        {!receiveActive && (
          <Alert
            type="success"
            showIcon
            style={{ marginBottom: 12 }}
            message="本单收货已完成"
            description="可在下方查看收货记录；若货物在暂存区，请完成上架移至存储库位。"
          />
        )}

        <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
          ASN: {order.asn?.asnNo ?? order.asnId ?? '—'} · 实收不得超过预约
        </Typography.Paragraph>

        <Tabs
          activeKey={pageTab}
          onChange={setPageTab}
          items={[
            {
              key: 'receive',
              label: receiveActive ? '收货操作' : '明细',
              children: (
                <>
                  <Typography.Title level={5} style={{ marginTop: 0 }}>
                    预约明细
                  </Typography.Title>
                  {linesTable}
                  {receiveActive && id && (
                    <div style={{ marginTop: 16 }}>
                      <InboundIqcPanel
                        orderId={id}
                        onUpdated={refreshOrder}
                        onPendingChange={setHasPendingIqc}
                      />
                    </div>
                  )}
                  {receiveActive ? (
                    <div style={{ marginTop: 16, maxWidth: 560 }}>{receiveForm}</div>
                  ) : (
                    !receiveActive &&
                    id && (
                      <Collapse
                        style={{ marginTop: 16 }}
                        items={[
                          {
                            key: 'iqc',
                            label: 'IQC 质检记录',
                            children: (
                              <InboundIqcPanel
                                orderId={id}
                                onUpdated={refreshOrder}
                                onPendingChange={setHasPendingIqc}
                              />
                            ),
                          },
                        ]}
                      />
                    )
                  )}
                </>
              ),
            },
            {
              key: 'records',
              label: `已收记录${order.receiveLines?.length ? ` (${order.receiveLines.length})` : ''}`,
              children: (
                <>
                  <Typography.Title level={5} style={{ marginTop: 0 }}>
                    已收记录
                  </Typography.Title>
                  {receiveRecordsTable}
                </>
              ),
            },
            ...(showPutaway
              ? [
                  {
                    key: 'putaway',
                    label: '上架',
                    children: <InboundPutawayPanel order={order} onUpdated={refreshOrder} />,
                  },
                ]
              : []),
          ]}
        />
      </div>
    </Card>
  );
}
