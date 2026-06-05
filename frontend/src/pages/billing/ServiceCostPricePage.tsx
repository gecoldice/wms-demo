import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  message,
} from "antd";
import { PlusOutlined, ReloadOutlined, SaveOutlined } from "@ant-design/icons";
import ResizableSplit from "../../components/ResizableSplit";
import FlexTableHost from "../../components/FlexTableHost";
import { billingApi, type FeeCatalogItem, type ServiceCostPrice } from "./api";
import { BILLING_CATEGORIES, CARGO_CLASSES, categoryLabel } from "./billing-constants";

const emptyForm = (): Partial<ServiceCostPrice> => ({
  cargoClass: "普货",
  tempCoeff: 1,
  isActive: true,
});

export default function ServiceCostPricePage() {
  const [form] = Form.useForm();
  const [list, setList] = useState<ServiceCostPrice[]>([]);
  const [catalog, setCatalog] = useState<FeeCatalogItem[]>([]);
  const [keyword, setKeyword] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [prices, cat] = await Promise.all([
        billingApi.listCostPrices({ keyword: keyword || undefined, category: categoryFilter }),
        billingApi.listFeeCatalog(),
      ]);
      setList(prices.data);
      setCatalog(cat.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [keyword, categoryFilter]);

  useEffect(() => {
    billingApi.initFoundation().catch(() => {});
    load();
  }, [load]);

  const feeOptions = useMemo(() => {
    const map = new Map<string, FeeCatalogItem>();
    for (const item of catalog) {
      const key = `${item.name}|${item.billingUnit}|${item.category}`;
      if (!map.has(key)) map.set(key, item);
    }
    return Array.from(map.values()).map((item) => ({
      value: `${item.name}|${item.billingUnit}|${item.category}`,
      label: `${item.name} · ${item.billingUnit}`,
      item,
    }));
  }, [catalog]);

  const selectRow = (row: ServiceCostPrice) => {
    setSelectedId(row.id);
    form.setFieldsValue(row);
  };

  const resetForm = () => {
    setSelectedId(null);
    form.setFieldsValue(emptyForm());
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
      unitPrice: opt.item.defaultCost,
      priceMin: opt.item.defaultCost ? opt.item.defaultCost * 0.8 : undefined,
      priceMax: opt.item.defaultCost ? opt.item.defaultCost * 1.2 : undefined,
    });
  };

  async function handleSave() {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (selectedId) {
        await billingApi.updateCostPrice(selectedId, values);
        message.success("成本价格已更新");
      } else {
        const res = await billingApi.createCostPrice(values);
        setSelectedId(res.data.id);
        message.success("成本价格已创建");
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
      { title: "费用名称", dataIndex: "feeName", ellipsis: true },
      { title: "服务项目", dataIndex: "serviceItem", width: 90, ellipsis: true },
      { title: "计费单位", dataIndex: "billingUnit", width: 80 },
      { title: "货类", dataIndex: "cargoClass", width: 70 },
      {
        title: "成本单价",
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
    ],
    [],
  );

  return (
    <div className="page-fill">
      <ResizableSplit
        className="resizable-split-fill"
        defaultLeftPct={42}
        minLeftPx={320}
        minRightPx={400}
        left={
          <Card
            className="panel-fill-card"
            title="成本价格目录"
            extra={
              <Space>
                <Select
                  allowClear
                  placeholder="费用分类"
                  style={{ width: 130 }}
                  value={categoryFilter}
                  onChange={setCategoryFilter}
                  options={BILLING_CATEGORIES}
                />
                <Input.Search
                  placeholder="费用名称/编码"
                  allowClear
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  onSearch={load}
                  style={{ width: 160 }}
                />
                <Button icon={<ReloadOutlined />} onClick={load} />
                <Button type="primary" icon={<PlusOutlined />} onClick={resetForm}>
                  新建
                </Button>
              </Space>
            }
          >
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
                  onRow={(record) => ({
                    onClick: () => selectRow(record),
                    style: {
                      cursor: "pointer",
                      background: record.id === selectedId ? "#f0e6ff" : undefined,
                    },
                  })}
                />
              )}
            </FlexTableHost>
          </Card>
        }
        right={
          <Card
            className="panel-fill-card"
            title={selectedId ? "编辑成本价格" : "新建成本价格"}
            extra={
              <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSave}>
                保存
              </Button>
            }
          >
            <Form form={form} layout="vertical" initialValues={emptyForm()}>
              <Row gutter={16}>
                <Col span={24}>
                  <Form.Item label="从计费目录选择">
                    <Select
                      allowClear
                      showSearch
                      placeholder="选择费用项目自动填充"
                      options={feeOptions}
                      onChange={onFeeSelect}
                      optionFilterProp="label"
                    />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="feeName" label="费用名称" rules={[{ required: true }]}>
                    <Input />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="billingUnit" label="计费单位" rules={[{ required: true }]}>
                    <Input />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="category" label="费用分类" rules={[{ required: true }]}>
                    <Select options={BILLING_CATEGORIES} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="cargoClass" label="适用货类">
                    <Select options={CARGO_CLASSES} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="unitPrice" label="成本单价(元)" rules={[{ required: true }]}>
                    <InputNumber min={0} precision={2} style={{ width: "100%" }} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="tempCoeff" label="温藏系数">
                    <InputNumber min={0.5} max={2} step={0.1} style={{ width: "100%" }} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="priceMin" label="价格下限">
                    <InputNumber min={0} precision={2} style={{ width: "100%" }} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="priceMax" label="价格上限">
                    <InputNumber min={0} precision={2} style={{ width: "100%" }} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="serviceItem" label="服务项目">
                    <Input />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="isActive" label="启用" valuePropName="checked">
                    <Switch />
                  </Form.Item>
                </Col>
                <Col span={24}>
                  <Form.Item name="remark" label="备注">
                    <Input.TextArea rows={2} />
                  </Form.Item>
                </Col>
              </Row>
            </Form>
          </Card>
        }
      />
    </div>
  );
}
