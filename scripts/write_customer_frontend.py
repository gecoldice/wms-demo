# -*- coding: utf-8 -*-
"""Write frontend customer maintenance files."""
from __future__ import annotations

import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def w(rel: str, content: str) -> None:
    path = os.path.join(ROOT, rel.replace("/", os.sep))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(content)
    print("wrote", rel)


INDEX = """export { default as CustomerMaintenancePage } from \"./CustomerMaintenancePage\";
"""

PAGE = r'''import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  message,
} from "antd";
import {
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import ResizableSplit from "../../components/ResizableSplit";
import FlexTableHost from "../../components/FlexTableHost";
import { masterApi, type CustomerProfile } from "../master/api";

const CUSTOMER_TYPES = [
  { value: "MANUFACTURER", label: "生产商" },
  { value: "DISTRIBUTOR", label: "分销商" },
  { value: "RETAILER", label: "零售商" },
  { value: "3PL", label: "3PL" },
  { value: "OTHER", label: "其他" },
];

const CUSTOMER_STATUS = [
  { value: "ACTIVE", label: "正常" },
  { value: "SUSPENDED", label: "暂停" },
  { value: "BLACKLIST", label: "黑名单" },
];

const CUSTOMER_LEVELS = [
  { value: "A", label: "A级" },
  { value: "B", label: "B级" },
  { value: "C", label: "C级" },
];

const emptyProfile = (): Partial<CustomerProfile> => ({
  customerStatus: "ACTIVE",
  isActive: true,
  contactInfo: {},
  financeInfo: { invoiceInfo: {} },
  contractInfo: {},
  businessRules: {},
  complianceInfo: {},
});

export default function CustomerMaintenancePage() {
  const [form] = Form.useForm();
  const [list, setList] = useState<CustomerProfile[]>([]);
  const [keyword, setKeyword] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lookupName, setLookupName] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await masterApi.listCustomerProfiles({ keyword: keyword || undefined });
      setList(res.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setSelectedId(null);
    setLookupName("");
    form.setFieldsValue(emptyProfile());
  };

  const selectRow = (row: CustomerProfile) => {
    setSelectedId(row.id);
    setLookupName(row.name);
    form.setFieldsValue({
      ...row,
      contactInfo: row.contactInfo ?? {},
      financeInfo: { invoiceInfo: {}, ...(row.financeInfo ?? {}) },
      contractInfo: row.contractInfo ?? {},
      businessRules: row.businessRules ?? {},
      complianceInfo: row.complianceInfo ?? {},
    });
  };

  async function handleLookup() {
    const name = lookupName.trim();
    if (!name) {
      message.warning("请输入公司名称");
      return;
    }
    try {
      const res = await masterApi.lookupCompany(name);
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
      message.success(d.fromCache ? "已从缓存加载工商信息" : `工商查询成功（${d.source}）`);
    } catch (e) {
      message.error(String(e));
    }
  }

  async function handleSave() {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (selectedId) {
        await masterApi.updateCustomerProfile(selectedId, values);
        message.success("客户档案已更新");
      } else {
        const res = await masterApi.createCustomerProfile(values);
        setSelectedId(res.data.id);
        message.success("客户档案已保存");
      }
      load();
    } catch (e) {
      if (e && typeof e === "object" && "errorFields" in e) return;
      message.error(String(e));
    } finally {
      setSaving(false);
    }
  }

  const columns = useMemo(
    () => [
      { title: "编码", dataIndex: "code", width: 90 },
      { title: "名称", dataIndex: "name", ellipsis: true },
      {
        title: "状态",
        dataIndex: "customerStatus",
        width: 80,
        render: (v: string) => {
          const item = CUSTOMER_STATUS.find((s) => s.value === v);
          const color = v === "ACTIVE" ? "green" : v === "BLACKLIST" ? "red" : "orange";
          return <Tag color={color}>{item?.label ?? v}</Tag>;
        },
      },
      { title: "信用代码", dataIndex: "creditCode", width: 160, ellipsis: true },
    ],
    [],
  );

  const tabItems = [
    {
      key: "basic",
      label: "基础身份",
      children: (
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="code" label="客户编码">
              <Input placeholder="留空自动生成" disabled={!!selectedId} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="shortName" label="简称">
              <Input />
            </Form.Item>
          </Col>
          <Col span={24}>
            <Form.Item name="name" label="公司全称" rules={[{ required: true, message: "请输入公司全称" }]}>
              <Input />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="creditCode" label="统一社会信用代码">
              <Input />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="legalPerson" label="法定代表人">
              <Input />
            </Form.Item>
          </Col>
          <Col span={24}>
            <Form.Item name="regAddress" label="注册地址">
              <Input />
            </Form.Item>
          </Col>
          <Col span={24}>
            <Form.Item name="businessAddress" label="经营地址">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="customerType" label="客户类型">
              <Select allowClear options={CUSTOMER_TYPES} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="industry" label="行业">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="customerStatus" label="客户状态">
              <Select options={CUSTOMER_STATUS} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="regCapital" label="注册资本">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="establishDate" label="成立日期">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="regStatus" label="登记状态">
              <Input />
            </Form.Item>
          </Col>
          <Col span={24}>
            <Form.Item name="businessScope" label="经营范围">
              <Input.TextArea rows={3} />
            </Form.Item>
          </Col>
        </Row>
      ),
    },
    {
      key: "contact",
      label: "联系信息",
      children: (
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item name={["contactInfo", "primaryContact"]} label="主联系人">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["contactInfo", "position"]} label="职务">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["contactInfo", "phone"]} label="电话">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["contactInfo", "email"]} label="邮箱">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["contactInfo", "emergencyContact"]} label="紧急联系人">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["contactInfo", "notifyPreference"]} label="通知偏好">
              <Select
                allowClear
                options={[
                  { value: "EMAIL", label: "邮件" },
                  { value: "SMS", label: "短信" },
                  { value: "WECHAT", label: "微信" },
                ]}
              />
            </Form.Item>
          </Col>
        </Row>
      ),
    },
    {
      key: "finance",
      label: "财务结算",
      children: (
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item name={["financeInfo", "currency"]} label="结算币种">
              <Select allowClear options={[{ value: "CNY", label: "人民币" }, { value: "USD", label: "美元" }]} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["financeInfo", "settlementMethod"]} label="结算方式">
              <Input placeholder="月结/现结" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["financeInfo", "paymentDays"]} label="账期(天)">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["financeInfo", "creditLimit"]} label="信用额度">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["financeInfo", "invoiceType"]} label="发票类型">
              <Input placeholder="专票/普票" />
            </Form.Item>
          </Col>
          <Col span={24}><strong>开票信息</strong></Col>
          <Col span={12}>
            <Form.Item name={["financeInfo", "invoiceInfo", "invoiceTitle"]} label="发票抬头">
              <Input />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={["financeInfo", "invoiceInfo", "taxId"]} label="税号">
              <Input />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={["financeInfo", "invoiceInfo", "bankName"]} label="开户行">
              <Input />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={["financeInfo", "invoiceInfo", "bankAccount"]} label="银行账号">
              <Input />
            </Form.Item>
          </Col>
        </Row>
      ),
    },
    {
      key: "contract",
      label: "合同协议",
      children: (
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item name={["contractInfo", "contractNo"]} label="合同编号">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["contractInfo", "validFrom"]} label="生效日期">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["contractInfo", "validTo"]} label="到期日期">
              <Input />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={["contractInfo", "rateTemplate"]} label="费率模板">
              <Input />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={["contractInfo", "attachmentUrl"]} label="附件链接">
              <Input />
            </Form.Item>
          </Col>
          <Col span={24}>
            <Form.Item name={["contractInfo", "additionalAgreements"]} label="补充协议">
              <Input.TextArea rows={3} />
            </Form.Item>
          </Col>
        </Row>
      ),
    },
    {
      key: "rules",
      label: "业务规则",
      children: (
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item name={["businessRules", "allowCrossDock"]} label="允许越库" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["businessRules", "allowReturn"]} label="允许退货" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["businessRules", "creditControlEnabled"]} label="信用控制" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["businessRules", "returnValidDays"]} label="退货有效期(天)">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["businessRules", "preferredShipChannel"]} label="Preferred Ship Channel">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["businessRules", "inventoryReserveStrategy"]} label="库存预留策略">
              <Input />
            </Form.Item>
          </Col>
        </Row>
      ),
    },
    {
      key: "compliance",
      label: "资质合规",
      children: (
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name={["complianceInfo", "industryLicense"]} label="行业许可证">
              <Input />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={["complianceInfo", "licenseValidTo"]} label="证照有效期">
              <Input />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["complianceInfo", "supplierAuditPassed"]} label="供应商审核通过" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={["complianceInfo", "blacklistFlag"]} label="黑名单标记" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Col>
        </Row>
      ),
    },
    {
      key: "other",
      label: "其他备注",
      children: (
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item name="customerSource" label="客户来源">
              <Input placeholder="展会/转介绍/线上" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="customerLevel" label="客户等级">
              <Select allowClear options={CUSTOMER_LEVELS} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="isActive" label="启用" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="estimatedOrders" label="预估单量">
              <Input />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="estimatedFee" label="预估费用">
              <Input />
            </Form.Item>
          </Col>
          <Col span={24}>
            <Form.Item name="remark" label="备注">
              <Input.TextArea rows={4} />
            </Form.Item>
          </Col>
        </Row>
      ),
    },
  ];

  return (
    <div className="page-fill">
      <ResizableSplit
        className="resizable-split-fill"
        defaultLeftPct={34}
        minLeftPx={300}
        minRightPx={480}
        left={
          <Card
            className="panel-fill-card"
            title="客户列表"
            extra={
              <Space>
                <Input.Search
                  placeholder="名称/编码/信用代码"
                  allowClear
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  onSearch={load}
                  style={{ width: 200 }}
                />
                <Button icon={<ReloadOutlined />} onClick={load} />
                <Button type="primary" icon={<PlusOutlined />} onClick={resetForm}>
                  新建
                </Button>
              </Space>
            }
          >
            <FlexTableHost>
              <Table
                rowKey="id"
                size="small"
                loading={loading}
                dataSource={list}
                columns={columns}
                pagination={false}
                onRow={(record) => ({
                  onClick: () => selectRow(record),
                  style: {
                    cursor: "pointer",
                    background: record.id === selectedId ? "#f0e6ff" : undefined,
                  },
                })}
              />
            </FlexTableHost>
          </Card>
        }
        right={
          <Card
            className="panel-fill-card"
            title={selectedId ? "编辑客户档案" : "新建客户档案"}
            extra={
              <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSave}>
                保存至 WMS
              </Button>
            }
          >
            <Space.Compact style={{ width: "100%", marginBottom: 16 }}>
              <Input
                placeholder="输入公司名称进行工商查询"
                value={lookupName}
                onChange={(e) => setLookupName(e.target.value)}
                onPressEnter={handleLookup}
              />
              <Button type="primary" icon={<SearchOutlined />} onClick={handleLookup}>
                工商查询
              </Button>
            </Space.Compact>
            <Form form={form} layout="vertical" initialValues={emptyProfile()}>
              <Tabs items={tabItems} />
            </Form>
          </Card>
        }
      />
    </div>
  );
}
'''


def main() -> None:
    w("frontend/src/pages/sales/index.tsx", INDEX)
    w("frontend/src/pages/sales/CustomerMaintenancePage.tsx", PAGE)
    print("done")


if __name__ == "__main__":
    main()
