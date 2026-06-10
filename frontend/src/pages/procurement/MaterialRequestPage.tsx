import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Form, InputNumber, Modal, Select, Space, Table, Tag, message } from 'antd';
import { MailOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import RelatedDataSelect, { ENTITY_SELECT } from '../../components/RelatedDataSelect';
import { masterApi } from '../master/api';
import { procurementApi, type MaterialPurchaseRequest, type ProcurementMaterial, type SupplierProfile } from './api';

const STATUS_COLOR: Record<string, string> = {
  OPEN: 'default',
  EMAILED: 'blue',
  CONFIRMED: 'cyan',
  CLOSED: 'green',
};

export default function MaterialRequestPage() {
  const [requests, setRequests] = useState<MaterialPurchaseRequest[]>([]);
  const [materials, setMaterials] = useState<ProcurementMaterial[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, mRes, sRes] = await Promise.all([
        procurementApi.listPurchaseRequests(),
        procurementApi.listMaterials(),
        masterApi.listSupplierProfiles(),
      ]);
      setRequests(rRes.data);
      setMaterials(mRes.data);
      setSuppliers(sRes.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleCreate() {
    try {
      const values = await form.validateFields();
      await procurementApi.createPurchaseRequest(values);
      message.success('需求单已创建');
      setModalOpen(false);
      form.resetFields();
      load();
    } catch (e) {
      if (e && typeof e === 'object' && 'errorFields' in e) return;
      message.error(String(e));
    }
  }

  async function handleSendEmail(id: string) {
    try {
      const res = await procurementApi.sendPurchaseRequestEmail(id);
      if (res.data.status === 'EMAILED') {
        message.success('邮件已发送');
      } else {
        message.warning('邮件未发送，请检查 SMTP 配置或手工联系供应商');
      }
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  return (
    <Card
      title="物料需求单"
      extra={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={load} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>手工补货</Button>
        </Space>
      }
    >
      <Table
        rowKey="id"
        loading={loading}
        dataSource={requests}
        columns={[
          { title: '需求单号', dataIndex: 'requestNo', width: 160 },
          { title: '物料', render: (_: unknown, r: MaterialPurchaseRequest) => r.material?.name ?? '-' },
          { title: '供应商', render: (_: unknown, r: MaterialPurchaseRequest) => r.supplier?.name ?? '-' },
          { title: '缺口数量', dataIndex: 'shortageQty', width: 100 },
          {
            title: '状态', dataIndex: 'status', width: 100,
            render: (v: string) => <Tag color={STATUS_COLOR[v]}>{v}</Tag>,
          },
          { title: '收件邮箱', dataIndex: 'emailTo', width: 160, ellipsis: true },
          {
            title: '操作', width: 120,
            render: (_: unknown, r: MaterialPurchaseRequest) =>
              r.status === 'OPEN' && (
                <Button size="small" icon={<MailOutlined />} onClick={() => handleSendEmail(r.id)}>
                  发送邮件
                </Button>
              ),
          },
        ]}
      />
      <Modal title="手工创建物料需求单" open={modalOpen} onOk={handleCreate} onCancel={() => setModalOpen(false)}>
        <Form form={form} layout="vertical">
          <Form.Item name="materialId" label="物料" rules={[{ required: true }]}>
            <RelatedDataSelect items={materials} config={ENTITY_SELECT.material} />
          </Form.Item>
          <Form.Item name="supplierId" label="供应商">
            <RelatedDataSelect allowClear items={suppliers} config={ENTITY_SELECT.supplier} />
          </Form.Item>
          <Form.Item name="shortageQty" label="需求数量" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
