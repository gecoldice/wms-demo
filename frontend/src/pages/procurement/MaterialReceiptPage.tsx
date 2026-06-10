import { useCallback, useEffect, useState } from 'react';
import {
  Button, Card, Form, Input, InputNumber, Modal, Select, Space, Table, Tag, message,
} from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import RelatedDataSelect, { ENTITY_SELECT } from '../../components/RelatedDataSelect';
import { masterApi, type Warehouse } from '../master/api';
import { procurementApi, type MaterialReceipt, type ProcurementMaterial, type SupplierProfile } from './api';

const STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  RECEIVED: 'green',
  CANCELLED: 'red',
};

export default function MaterialReceiptPage() {
  const [receipts, setReceipts] = useState<MaterialReceipt[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierProfile[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [materials, setMaterials] = useState<ProcurementMaterial[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, sRes, wRes, mRes] = await Promise.all([
        procurementApi.listReceipts(),
        masterApi.listSupplierProfiles(),
        masterApi.listWarehouses(),
        procurementApi.listMaterials(),
      ]);
      setReceipts(rRes.data);
      setSuppliers(sRes.data);
      setWarehouses(wRes.data);
      setMaterials(mRes.data);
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
      await procurementApi.createReceipt(values);
      message.success('入库单已创建');
      setModalOpen(false);
      form.resetFields();
      load();
    } catch (e) {
      if (e && typeof e === 'object' && 'errorFields' in e) return;
      message.error(String(e));
    }
  }

  async function handleReceive(id: string) {
    try {
      await procurementApi.receiveReceipt(id);
      message.success('收货入账完成');
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  return (
    <Card
      title="物料入库"
      extra={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={load} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>新建入库单</Button>
        </Space>
      }
    >
      <Table
        rowKey="id"
        loading={loading}
        dataSource={receipts}
        columns={[
          { title: '入库单号', dataIndex: 'receiptNo', width: 160 },
          { title: '供应商', render: (_: unknown, r: MaterialReceipt) => r.supplier?.name ?? '-' },
          { title: '仓库', render: (_: unknown, r: MaterialReceipt) => r.warehouse?.name ?? '-' },
          {
            title: '状态', dataIndex: 'status', width: 90,
            render: (v: string) => <Tag color={STATUS_COLOR[v]}>{v}</Tag>,
          },
          {
            title: '明细', ellipsis: true,
            render: (_: unknown, r: MaterialReceipt) =>
              r.lines?.map((l) => `${l.material?.code ?? l.materialId}×${l.expectedQty}`).join('; '),
          },
          {
            title: '操作', width: 120,
            render: (_: unknown, r: MaterialReceipt) =>
              r.status === 'DRAFT' && (
                <Button size="small" type="primary" onClick={() => handleReceive(r.id)}>确认收货</Button>
              ),
          },
        ]}
      />
      <Modal title="新建物料入库单" open={modalOpen} onOk={handleCreate} onCancel={() => setModalOpen(false)} width={640}>
        <Form form={form} layout="vertical" initialValues={{ lines: [{}] }}>
          <Form.Item name="supplierId" label="供应商" rules={[{ required: true }]}>
            <RelatedDataSelect items={suppliers} config={ENTITY_SELECT.supplier} />
          </Form.Item>
          <Form.Item name="warehouseId" label="收货仓库" rules={[{ required: true }]}>
            <RelatedDataSelect items={warehouses} config={ENTITY_SELECT.warehouse} />
          </Form.Item>
          <Form.List name="lines">
            {(fields, { add, remove }) => (
              <>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" style={{ display: 'flex', marginBottom: 8 }}>
                    <Form.Item {...field} name={[field.name, 'materialId']} rules={[{ required: true }]} label="物料">
                      <RelatedDataSelect style={{ width: 200 }} items={materials} config={ENTITY_SELECT.material} />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'expectedQty']} rules={[{ required: true }]} label="数量">
                      <InputNumber min={0} />
                    </Form.Item>
                    <Button danger onClick={() => remove(field.name)}>删除</Button>
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add()} block>添加明细行</Button>
              </>
            )}
          </Form.List>
          <Form.Item name="remark" label="备注"><Input.TextArea /></Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
