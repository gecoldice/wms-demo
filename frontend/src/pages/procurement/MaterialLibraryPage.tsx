import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button, Card, Col, Form, Input, InputNumber, Row, Select, Space, Switch, Table, Tag, Tree, message,
} from 'antd';
import { PlusOutlined, ReloadOutlined, SaveOutlined } from '@ant-design/icons';
import ResizableSplit from '../../components/ResizableSplit';
import FlexTableHost from '../../components/FlexTableHost';
import RelatedDataSelect, { ENTITY_SELECT } from '../../components/RelatedDataSelect';
import { masterApi, type UnitDefinition, type Warehouse } from '../master/api';
import { procurementApi, type MaterialCategory, type ProcurementMaterial, type SupplierProfile } from './api';

const STOCK_POLICY = [
  { value: 'STOCKED', label: '长期备货' },
  { value: 'ON_DEMAND', label: '用时采购' },
];

const STOCK_STATUS_COLOR: Record<string, string> = {
  NORMAL: 'green',
  WARNING: 'orange',
  OUT_OF_STOCK: 'red',
};

function toTreeNodes(cats: MaterialCategory[]): { key: string; title: string; children?: ReturnType<typeof toTreeNodes> }[] {
  return cats.map((c) => ({
    key: c.id,
    title: c.name,
    children: c.children?.length ? toTreeNodes(c.children) : undefined,
  }));
}

export default function MaterialLibraryPage() {
  const [form] = Form.useForm();
  const [categories, setCategories] = useState<MaterialCategory[]>([]);
  const [materials, setMaterials] = useState<ProcurementMaterial[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierProfile[]>([]);
  const [units, setUnits] = useState<UnitDefinition[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [categoryId, setCategoryId] = useState<string>();
  const [keyword, setKeyword] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, matRes, supRes, unitRes, whRes] = await Promise.all([
        procurementApi.listCategories(true),
        procurementApi.listMaterials({ categoryId, keyword: keyword || undefined }),
        masterApi.listSupplierProfiles(),
        masterApi.listUnitDefinitions(),
        masterApi.listWarehouses(),
      ]);
      setCategories(catRes.data);
      setMaterials(matRes.data);
      setSuppliers(supRes.data);
      setUnits(unitRes.data);
      setWarehouses(whRes.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [categoryId, keyword]);

  useEffect(() => { load(); }, [load]);

  const selectRow = (row: ProcurementMaterial) => {
    setSelectedId(row.id);
    form.setFieldsValue(row);
  };

  async function handleSave() {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (selectedId) {
        await procurementApi.updateMaterial(selectedId, values);
        message.success('物料已更新');
      } else {
        const res = await procurementApi.createMaterial(values);
        setSelectedId(res.data.id);
        message.success('物料已创建');
      }
      load();
    } catch (e) {
      if (e && typeof e === 'object' && 'errorFields' in e) return;
      message.error(String(e));
    } finally {
      setSaving(false);
    }
  }

  const columns = useMemo(() => [
    { title: '编码', dataIndex: 'code', width: 80 },
    { title: '名称', dataIndex: 'name', ellipsis: true },
    { title: '分类', width: 100, render: (_: unknown, r: ProcurementMaterial) => r.category?.name ?? '-' },
    {
      title: '备货策略', dataIndex: 'stockPolicy', width: 90,
      render: (v: string) => STOCK_POLICY.find((s) => s.value === v)?.label ?? v,
    },
    { title: '可用库存', dataIndex: 'qtyAvailable', width: 90, render: (v: number) => v ?? 0 },
    { title: '安全库存', dataIndex: 'safetyStockQty', width: 90, render: (v: number) => v ?? '-' },
    {
      title: '状态', dataIndex: 'stockStatus', width: 80,
      render: (v: string) => v ? <Tag color={STOCK_STATUS_COLOR[v]}>{v}</Tag> : '-',
    },
  ], []);

  return (
    <Card title="物料库">
      <ResizableSplit
        left={
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 8 }}>
            <Tree
              treeData={[{ key: '', title: '全部分类' }, ...toTreeNodes(categories)]}
              defaultExpandAll
              onSelect={(keys) => setCategoryId((keys[0] as string) || undefined)}
            />
            <Space>
              <Input placeholder="搜索" value={keyword} onChange={(e) => setKeyword(e.target.value)} onPressEnter={load} />
              <Button icon={<ReloadOutlined />} onClick={load} />
            </Space>
            <FlexTableHost>
              {(scrollY) => (
                <Table
                  rowKey="id"
                  size="small"
                  loading={loading}
                  dataSource={materials}
                  columns={columns}
                  pagination={{ pageSize: 12 }}
                  scroll={{ y: scrollY }}
                  rowClassName={(r) => (r.id === selectedId ? 'ant-table-row-selected' : '')}
                  onRow={(r) => ({ onClick: () => selectRow(r) })}
                />
              )}
            </FlexTableHost>
          </div>
        }
        right={
          <div style={{ padding: '0 8px' }}>
            <Space style={{ marginBottom: 12 }}>
              <Button icon={<PlusOutlined />} onClick={() => { setSelectedId(null); form.resetFields(); form.setFieldsValue({ stockPolicy: 'STOCKED', isActive: true }); }}>
                新建物料
              </Button>
              <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSave}>保存</Button>
            </Space>
            <Form form={form} layout="vertical" initialValues={{ stockPolicy: 'STOCKED', isActive: true }}>
              <Row gutter={16}>
                <Col span={8}><Form.Item name="code" label="物料编码"><Input placeholder="留空自动生成 M0001" disabled={!!selectedId} /></Form.Item></Col>
                <Col span={16}><Form.Item name="name" label="物料名称" rules={[{ required: true }]}><Input /></Form.Item></Col>
                <Col span={12}><Form.Item name="categoryId" label="分类"><Select allowClear options={categories.flatMap((c) => [c, ...(c.children ?? [])]).map((c) => ({ value: c.id, label: c.name }))} /></Form.Item></Col>
                <Col span={12}><Form.Item name="spec" label="规格型号"><Input /></Form.Item></Col>
                <Col span={8}>
                  <Form.Item name="unit" label="单位" rules={[{ required: true }]}>
                    <RelatedDataSelect items={units} config={ENTITY_SELECT.unit} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="stockPolicy" label="备货策略">
                    <Select options={STOCK_POLICY} />
                  </Form.Item>
                </Col>
                <Col span={8}><Form.Item name="safetyStockQty" label="安全库存"><InputNumber min={0} style={{ width: '100%' }} /></Form.Item></Col>
                <Col span={12}>
                  <Form.Item name="defaultSupplierId" label="默认供应商">
                    <RelatedDataSelect allowClear items={suppliers} config={ENTITY_SELECT.supplier} />
                  </Form.Item>
                </Col>
                <Col span={12}><Form.Item name="unitPrice" label="参考单价"><InputNumber min={0} precision={4} style={{ width: '100%' }} /></Form.Item></Col>
                <Col span={12}>
                  <Form.Item name="warehouseId" label="默认仓库">
                    <RelatedDataSelect allowClear items={warehouses} config={ENTITY_SELECT.warehouse} />
                  </Form.Item>
                </Col>
                <Col span={12}><Form.Item name="isActive" label="启用" valuePropName="checked"><Switch /></Form.Item></Col>
                <Col span={24}><Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item></Col>
              </Row>
            </Form>
          </div>
        }
      />
    </Card>
  );
}
