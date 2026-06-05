import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button, Card, Col, Form, Input, InputNumber, Row, Select, Space, Switch, Table, Tabs, Tag, message,
} from 'antd';
import { PlusOutlined, ReloadOutlined, SaveOutlined, SearchOutlined } from '@ant-design/icons';
import ResizableSplit from '../../components/ResizableSplit';
import FlexTableHost from '../../components/FlexTableHost';
import { masterApi } from '../master/api';
import type { SupplierProfile } from './api';

const SUPPLIER_STATUS = [
  { value: 'ACTIVE', label: '正常' },
  { value: 'SUSPENDED', label: '暂停' },
  { value: 'BLACKLIST', label: '黑名单' },
];

const emptyProfile = (): Partial<SupplierProfile> => ({
  supplierStatus: 'ACTIVE',
  isActive: true,
  contactInfo: { notifyPreference: 'EMAIL' },
  procurementRules: {},
});

export default function SupplierMaintenancePage() {
  const [form] = Form.useForm();
  const [list, setList] = useState<SupplierProfile[]>([]);
  const [keyword, setKeyword] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lookupName, setLookupName] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await masterApi.listSupplierProfiles({ keyword: keyword || undefined });
      setList(res.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => { load(); }, [load]);

  const selectRow = (row: SupplierProfile) => {
    setSelectedId(row.id);
    setLookupName(row.name);
    form.setFieldsValue({
      ...row,
      contactInfo: row.contactInfo ?? {},
      procurementRules: row.procurementRules ?? {},
    });
  };

  async function handleLookup() {
    const name = lookupName.trim();
    if (!name) { message.warning('请输入公司名称'); return; }
    try {
      const res = await masterApi.lookupSupplierCompany(name);
      const d = res.data;
      form.setFieldsValue({
        name: d.fullName,
        creditCode: d.creditCode,
        legalPerson: d.legalPerson,
        regAddress: d.regAddress,
        regCapital: d.regCapital,
        establishDate: d.establishDate,
        businessScope: d.businessScope,
        regStatus: d.regStatus,
        industry: d.industry,
        apiSource: d.source,
      });
      message.success(d.fromCache ? '已从缓存加载工商信息' : `工商查询成功（${d.source}）`);
    } catch (e) {
      message.error(String(e));
    }
  }

  async function handleSave() {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (selectedId) {
        await masterApi.updateSupplierProfile(selectedId, values);
        message.success('供应商档案已更新');
      } else {
        const res = await masterApi.createSupplierProfile(values);
        setSelectedId(res.data.id);
        message.success('供应商档案已保存');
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
    { title: '编码', dataIndex: 'code', width: 90 },
    { title: '名称', dataIndex: 'name', ellipsis: true },
    {
      title: '状态', dataIndex: 'supplierStatus', width: 80,
      render: (v: string) => {
        const item = SUPPLIER_STATUS.find((s) => s.value === v);
        const color = v === 'ACTIVE' ? 'green' : v === 'BLACKLIST' ? 'red' : 'orange';
        return <Tag color={color}>{item?.label ?? v}</Tag>;
      },
    },
    {
      title: '邮箱', width: 160, ellipsis: true,
      render: (_: unknown, r: SupplierProfile) => r.contactInfo?.email ?? '-',
    },
  ], []);

  const tabItems = [
    {
      key: 'basic',
      label: '基础身份',
      children: (
        <Row gutter={16}>
          <Col span={12}><Form.Item name="code" label="供应商编码"><Input placeholder="留空自动生成" disabled={!!selectedId} /></Form.Item></Col>
          <Col span={12}><Form.Item name="shortName" label="简称"><Input /></Form.Item></Col>
          <Col span={24}><Form.Item name="name" label="公司全称" rules={[{ required: true }]}><Input /></Form.Item></Col>
          <Col span={12}><Form.Item name="creditCode" label="统一社会信用代码"><Input /></Form.Item></Col>
          <Col span={12}><Form.Item name="legalPerson" label="法定代表人"><Input /></Form.Item></Col>
          <Col span={24}><Form.Item name="regAddress" label="注册地址"><Input /></Form.Item></Col>
          <Col span={12}>
            <Form.Item name="supplierStatus" label="状态">
              <Select options={SUPPLIER_STATUS} />
            </Form.Item>
          </Col>
          <Col span={12}><Form.Item name="isActive" label="启用" valuePropName="checked"><Switch /></Form.Item></Col>
        </Row>
      ),
    },
    {
      key: 'contact',
      label: '联系信息',
      children: (
        <Row gutter={16}>
          <Col span={12}><Form.Item name={['contactInfo', 'primaryContact']} label="主联系人"><Input /></Form.Item></Col>
          <Col span={12}><Form.Item name={['contactInfo', 'phone']} label="电话"><Input /></Form.Item></Col>
          <Col span={12}>
            <Form.Item name={['contactInfo', 'email']} label="联系邮箱" rules={[{ type: 'email', message: '请输入有效邮箱' }]}>
              <Input placeholder="物料需求单邮件主送地址" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={['contactInfo', 'notifyPreference']} label="通知偏好">
              <Select options={[{ value: 'EMAIL', label: '邮件' }, { value: 'SMS', label: '短信' }]} />
            </Form.Item>
          </Col>
        </Row>
      ),
    },
    {
      key: 'procurement',
      label: '采购规则',
      children: (
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name={['procurementRules', 'requireAsn']} label="要求 ASN" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={['procurementRules', 'leadTimeDays']} label="默认交货周期(天)">
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col span={24}><Form.Item name="remark" label="备注"><Input.TextArea rows={3} /></Form.Item></Col>
        </Row>
      ),
    },
  ];

  return (
    <Card title="供应商档案">
      <ResizableSplit
        left={
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Space style={{ marginBottom: 8 }}>
              <Input
                placeholder="搜索名称/编码"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onPressEnter={load}
                style={{ width: 180 }}
              />
              <Button icon={<SearchOutlined />} onClick={load} />
              <Button icon={<ReloadOutlined />} onClick={load} />
              <Button icon={<PlusOutlined />} onClick={() => { setSelectedId(null); setLookupName(''); form.setFieldsValue(emptyProfile()); }}>
                新建
              </Button>
            </Space>
            <FlexTableHost>
              {(scrollY) => (
                <Table
                  rowKey="id"
                  size="small"
                  loading={loading}
                  dataSource={list}
                  columns={columns}
                  pagination={{ pageSize: 15 }}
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
              <Input
                placeholder="输入公司名称进行工商查询"
                value={lookupName}
                onChange={(e) => setLookupName(e.target.value)}
                style={{ width: 280 }}
              />
              <Button icon={<SearchOutlined />} onClick={handleLookup}>工商查询</Button>
              <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSave}>保存</Button>
            </Space>
            <Form form={form} layout="vertical" initialValues={emptyProfile()}>
              <Tabs items={tabItems} />
            </Form>
          </div>
        }
      />
    </Card>
  );
}
