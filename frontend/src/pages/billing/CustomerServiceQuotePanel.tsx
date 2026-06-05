import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  message,
} from "antd";
import { CopyOutlined, PlusOutlined, ReloadOutlined } from "@ant-design/icons";
import FlexTableHost from "../../components/FlexTableHost";
import { billingApi, type CustomerServiceQuote, type FeeCatalogItem } from "./api";
import { BILLING_CATEGORIES, CARGO_CLASSES, categoryLabel } from "./billing-constants";

interface Props {
  customerId: string | null;
  customerName?: string;
}

export default function CustomerServiceQuotePanel({ customerId, customerName }: Props) {
  const [form] = Form.useForm();
  const [list, setList] = useState<CustomerServiceQuote[]>([]);
  const [catalog, setCatalog] = useState<FeeCatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!customerId) {
      setList([]);
      return;
    }
    setLoading(true);
    try {
      const [quotes, cat] = await Promise.all([
        billingApi.listCustomerQuotes(customerId),
        billingApi.listFeeCatalog(),
      ]);
      setList(quotes.data);
      setCatalog(cat.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    load();
  }, [load]);

  const feeOptions = useMemo(
    () =>
      catalog.map((item) => ({
        value: `${item.name}|${item.billingUnit}|${item.category}`,
        label: `${item.name} · ${item.billingUnit}`,
        item,
      })),
    [catalog],
  );

  const openCreate = () => {
    setEditingId(null);
    form.resetFields();
    form.setFieldsValue({ cargoClass: "普货", tempCoeff: 1, isActive: true });
    setModalOpen(true);
  };

  const openEdit = (row: CustomerServiceQuote) => {
    setEditingId(row.id);
    form.setFieldsValue(row);
    setModalOpen(true);
  };

  const onFeeSelect = (val: string) => {
    const opt = feeOptions.find((o) => o.value === val);
    if (!opt) return;
    form.setFieldsValue({
      feeName: opt.item.name,
      billingUnit: opt.item.billingUnit,
      category: opt.item.category,
      feeCode: opt.item.code,
      serviceItem: opt.item.serviceItem,
      unitPrice: opt.item.defaultQuote,
    });
  };

  async function handleSave() {
    if (!customerId) return;
    try {
      const values = await form.validateFields();
      if (editingId) {
        await billingApi.updateCustomerQuote(customerId, editingId, values);
        message.success("报价已更新");
      } else {
        await billingApi.createCustomerQuote(customerId, values);
        message.success("报价已创建");
      }
      setModalOpen(false);
      load();
    } catch (e) {
      if (e && typeof e === "object" && "errorFields" in e) return;
      message.error(String(e));
    }
  }

  async function handleCopyFromCost() {
    if (!customerId) return;
    Modal.confirm({
      title: "从成本价生成客户报价",
      content: "将按成本价加价20%生成客户报价（仅当客户尚无报价时可用）",
      onOk: async () => {
        try {
          const res = await billingApi.copyQuotesFromCost(customerId);
          message.success(`已生成 ${res.data.length} 条报价`);
          load();
        } catch (e) {
          message.error(String(e));
        }
      },
    });
  }

  const columns = useMemo(
    () => [
      { title: "编码", dataIndex: "code", width: 90 },
      { title: "费用名称", dataIndex: "feeName", ellipsis: true },
      { title: "单位", dataIndex: "billingUnit", width: 70 },
      { title: "货类", dataIndex: "cargoClass", width: 60 },
      {
        title: "报价(元)",
        dataIndex: "unitPrice",
        width: 90,
        render: (v: number) => `¥${Number(v).toFixed(2)}`,
      },
      {
        title: "分类",
        dataIndex: "category",
        width: 100,
        render: (v: string) => <Tag>{categoryLabel(v)}</Tag>,
      },
      {
        title: "操作",
        width: 70,
        render: (_: unknown, row: CustomerServiceQuote) => (
          <Button type="link" size="small" onClick={() => openEdit(row)}>
            编辑
          </Button>
        ),
      },
    ],
    [feeOptions],
  );

  if (!customerId) {
    return <div style={{ padding: 24, color: "#888" }}>请先在左侧选择客户，再维护服务报价</div>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <Space style={{ marginBottom: 12 }}>
        <span>
          客户：<strong>{customerName}</strong>
        </span>
        <Button icon={<ReloadOutlined />} onClick={load} />
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          新增报价
        </Button>
        <Button icon={<CopyOutlined />} onClick={handleCopyFromCost}>
          从成本价生成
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
            pagination={false}
            scroll={{ y: scrollY }}
          />
        )}
      </FlexTableHost>

      <Modal
        title={editingId ? "编辑服务报价" : "新增服务报价"}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={handleSave}
        width={640}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item label="从计费目录选择">
            <Select allowClear showSearch placeholder="选择费用项目" options={feeOptions} onChange={onFeeSelect} />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="feeName" label="费用名称" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="billingUnit" label="计费单位" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="category" label="费用分类" rules={[{ required: true }]}>
                <Select options={BILLING_CATEGORIES} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="cargoClass" label="适用货类">
                <Select options={CARGO_CLASSES} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="unitPrice" label="报价单价(元)" rules={[{ required: true }]}>
                <InputNumber min={0} precision={2} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="tempCoeff" label="温藏系数">
                <InputNumber min={0.5} max={2} step={0.1} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="remark" label="备注">
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="isActive" label="启用" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
