import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Table,
  Tag,
  message,
} from 'antd';
import { inboundApi, type IqcInspection } from '../pages/inbound/api';

const RESULT_LABEL: Record<string, string> = {
  PASS: '合格',
  FAIL: '不合格',
};

const STATUS_COLOR: Record<string, string> = {
  PENDING: 'orange',
  COMPLETED: 'green',
};

interface Props {
  orderId: string;
  compact?: boolean;
  onUpdated?: () => void;
  onPendingChange?: (hasPending: boolean) => void;
}

export function useInboundIqc(orderId: string | undefined) {
  const [iqcList, setIqcList] = useState<IqcInspection[]>([]);
  const [loading, setLoading] = useState(false);

  const loadIqc = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    try {
      const res = await inboundApi.listIqc(orderId);
      setIqcList(res.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadIqc();
  }, [loadIqc]);

  const pendingIqc = iqcList.filter((i) => i.status === 'PENDING');
  const hasPendingIqc = pendingIqc.length > 0;

  return { iqcList, pendingIqc, hasPendingIqc, loading, loadIqc };
}

export default function InboundIqcPanel({ orderId, compact, onUpdated, onPendingChange }: Props) {
  const { iqcList, pendingIqc, hasPendingIqc, loading, loadIqc } = useInboundIqc(orderId);
  const [iqcModal, setIqcModal] = useState<IqcInspection | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    if (!loading) onPendingChange?.(hasPendingIqc);
  }, [loading, hasPendingIqc, onPendingChange]);

  async function submitIqc() {
    if (!iqcModal) return;
    const v = await form.validateFields();
    setSubmitting(true);
    try {
      await inboundApi.submitIqc(orderId, {
        lineId: iqcModal.lineId,
        result: v.result,
        sampleQty: v.sampleQty,
        remark: v.remark,
      });
      message.success('IQC 检验已提交');
      setIqcModal(null);
      form.resetFields();
      await loadIqc();
      onUpdated?.();
    } catch (e) {
      message.error(String(e));
    } finally {
      setSubmitting(false);
    }
  }

  if (!iqcList.length) return null;

  return (
    <>
      <Card
        size={compact ? 'small' : 'default'}
        title={`IQC 来料质检${hasPendingIqc ? ` · ${pendingIqc.length} 项待检` : ''}`}
        style={{ marginBottom: 16 }}
      >
        {hasPendingIqc && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message="需质检物料须先完成 IQC 检验后方可收货"
            description="请在下方提交检验结果（合格/不合格），合格后方可扫码或手工收货。"
          />
        )}
        <Table
          size="small"
          rowKey="id"
          loading={loading}
          dataSource={iqcList}
          pagination={false}
          columns={[
            {
              title: '物料',
              render: (_, r) =>
                r.line?.ownerMaterialNo ?? r.sku?.materialNo ?? r.skuId,
            },
            {
              title: '品名',
              ellipsis: true,
              render: (_, r) => r.sku?.nameCn ?? '—',
            },
            { title: '应检数量', dataIndex: 'requiredQty', width: 100 },
            {
              title: '抽检数',
              dataIndex: 'sampleQty',
              width: 80,
              render: (v: string) => v ?? '—',
            },
            {
              title: '状态',
              dataIndex: 'status',
              width: 80,
              render: (v: string) => (
                <Tag color={STATUS_COLOR[v] ?? 'default'}>
                  {v === 'PENDING' ? '待检' : '已完成'}
                </Tag>
              ),
            },
            {
              title: '结果',
              dataIndex: 'result',
              width: 80,
              render: (v: string) =>
                v ? (
                  <Tag color={v === 'PASS' ? 'green' : 'red'}>
                    {RESULT_LABEL[v] ?? v}
                  </Tag>
                ) : (
                  '—'
                ),
            },
            {
              title: '操作',
              width: 100,
              render: (_, r) =>
                r.status === 'PENDING' ? (
                  <Button
                    size="small"
                    type="primary"
                    onClick={() => {
                      setIqcModal(r);
                      form.setFieldsValue({
                        sampleQty: Number(r.requiredQty),
                        result: 'PASS',
                      });
                    }}
                  >
                    录入检验
                  </Button>
                ) : null,
            },
          ]}
        />
      </Card>

      <Modal
        title={`IQC 检验 — ${iqcModal?.line?.ownerMaterialNo ?? ''}`}
        open={!!iqcModal}
        onOk={submitIqc}
        confirmLoading={submitting}
        onCancel={() => {
          setIqcModal(null);
          form.resetFields();
        }}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="result"
            label="检验结果"
            rules={[{ required: true, message: '请选择检验结果' }]}
          >
            <Select
              options={[
                { value: 'PASS', label: '合格 — 允许收货' },
                { value: 'FAIL', label: '不合格 — 禁止收货' },
              ]}
            />
          </Form.Item>
          <Form.Item name="sampleQty" label="抽检数量">
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={2} placeholder="外观、包装、标签等检验说明" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
