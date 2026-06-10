import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import {
  CalculatorOutlined,
  CheckOutlined,
  EyeOutlined,
  LinkOutlined,
  PlusOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import ResizableSplit from "../../components/ResizableSplit";
import FlexTableHost from "../../components/FlexTableHost";
import RelatedDataSelect, { ENTITY_SELECT } from "../../components/RelatedDataSelect";
import { masterApi, type CustomerProfile, type Owner } from "../master/api";
import {
  billingApi,
  type BillableOrder,
  type BillingStatement,
  type BillingStatementLine,
  type BillingStatementOrder,
} from "./api";
import { categoryLabel, statusColor, statusLabel } from "./billing-constants";

export default function AutoBillingPage() {
  const [form] = Form.useForm();
  const [owners, setOwners] = useState<Owner[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [statements, setStatements] = useState<BillingStatement[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<BillingStatement | null>(null);
  const [loading, setLoading] = useState(false);
  const [bindModalOpen, setBindModalOpen] = useState(false);
  const [billableOrders, setBillableOrders] = useState<BillableOrder[]>([]);
  const [selectedOrderKeys, setSelectedOrderKeys] = useState<string[]>([]);
  const [calculating, setCalculating] = useState(false);
  const [storagePreviewOpen, setStoragePreviewOpen] = useState(false);
  const [storagePreview, setStoragePreview] = useState<{
    snapshot: Record<string, unknown>;
    lines: BillingStatementLine[];
    totalAmount: number;
  } | null>(null);

  const loadStatements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await billingApi.listStatements();
      setStatements(res.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    try {
      const res = await billingApi.getStatement(id);
      setDetail(res.data);
    } catch (e) {
      message.error(String(e));
    }
  }, []);

  useEffect(() => {
    masterApi.listOwners().then((r) => setOwners(r.data)).catch(() => {});
    masterApi.listCustomerProfiles().then((r) => setCustomers(r.data)).catch(() => {});
    billingApi.initFoundation().catch(() => {});
    loadStatements();
  }, [loadStatements]);

  useEffect(() => {
    if (selectedId) loadDetail(selectedId);
    else setDetail(null);
  }, [selectedId, loadDetail]);

  async function handleCreate() {
    try {
      const values = await form.validateFields();
      const body = {
        ownerId: values.ownerId,
        customerId: values.customerId,
        billingMode: values.billingMode ?? "T+0",
        remark: values.remark,
        periodStart: values.period?.[0]?.format("YYYY-MM-DD"),
        periodEnd: values.period?.[1]?.format("YYYY-MM-DD"),
      };
      const res = await billingApi.createStatement(body);
      message.success(`费用单已创建：${res.data.statementNo}`);
      setSelectedId(res.data.id);
      loadStatements();
    } catch (e) {
      if (e && typeof e === "object" && "errorFields" in e) return;
      message.error(String(e));
    }
  }

  async function openBindModal() {
    if (!detail) return;
    try {
      const res = await billingApi.listBillableOrders({
        ownerId: detail.ownerId,
        customerId: detail.customerId,
      });
      setBillableOrders(res.data);
      setSelectedOrderKeys([]);
      setBindModalOpen(true);
    } catch (e) {
      message.error(String(e));
    }
  }

  async function handleBind() {
    if (!detail || !selectedOrderKeys.length) {
      message.warning("请选择要绑定的订单");
      return;
    }
    const orders = selectedOrderKeys.map((key) => {
      const [orderType, orderId] = key.split(":");
      return { orderType, orderId };
    });
    try {
      await billingApi.bindOrders(detail.id, orders);
      message.success(`已绑定 ${orders.length} 个订单`);
      setBindModalOpen(false);
      loadDetail(detail.id);
      loadStatements();
    } catch (e) {
      message.error(String(e));
    }
  }

  async function handleCalculate() {
    if (!detail) return;
    setCalculating(true);
    try {
      const res = await billingApi.calculate(detail.id);
      const snap = res.meta.storageSnapshot as Record<string, unknown> | undefined;
      const storageHint = snap?.billingDays
        ? `，含 ${snap.billingDays} 天存储费`
        : "";
      message.success(
        `自动计费完成，共 ${res.meta.lineCount} 条明细，合计 ¥${Number(res.data.totalAmount).toFixed(2)}${storageHint}`,
      );
      setDetail(res.data);
      loadStatements();
    } catch (e) {
      message.error(String(e));
    } finally {
      setCalculating(false);
    }
  }

  async function handleStoragePreview() {
    if (!detail) return;
    try {
      const res = await billingApi.previewStorage(detail.id);
      setStoragePreview(res.data);
      setStoragePreviewOpen(true);
    } catch (e) {
      message.error(String(e));
    }
  }

  async function handleConfirm() {
    if (!detail) return;
    Modal.confirm({
      title: "确认费用单",
      content: `确认费用单 ${detail.statementNo}，应收合计 ¥${Number(detail.totalAmount).toFixed(2)}`,
      onOk: async () => {
        const res = await billingApi.confirm(detail.id);
        setDetail(res.data);
        loadStatements();
        message.success("费用单已确认");
      },
    });
  }

  const statementColumns = useMemo(
    () => [
      { title: "费用单号", dataIndex: "statementNo", width: 160 },
      {
        title: "状态",
        dataIndex: "status",
        width: 80,
        render: (v: string) => <Tag color={statusColor(v)}>{statusLabel(v)}</Tag>,
      },
      { title: "订单数", dataIndex: "orderCount", width: 70 },
      {
        title: "应收(元)",
        dataIndex: "totalAmount",
        width: 100,
        render: (v: number) => (v ? `¥${Number(v).toFixed(2)}` : "-"),
      },
      {
        title: "成本(元)",
        dataIndex: "totalCost",
        width: 100,
        render: (v: number) => (v ? `¥${Number(v).toFixed(2)}` : "-"),
      },
    ],
    [],
  );

  const orderColumns = useMemo(
    () => [
      {
        title: "类型",
        dataIndex: "orderType",
        width: 70,
        render: (v: string) => (v === "INBOUND" ? <Tag color="blue">入库</Tag> : <Tag color="orange">出库</Tag>),
      },
      { title: "订单编号", dataIndex: "orderNo" },
      { title: "状态", dataIndex: "orderStatus", width: 90 },
      { title: "货类", dataIndex: "cargoClass", width: 70 },
      { title: "温区", dataIndex: "tempZone", width: 70 },
      {
        title: "件数",
        width: 60,
        render: (_: unknown, row: BillingStatementOrder) => {
          const el = row.elements as { pieceCount?: number } | undefined;
          return el?.pieceCount ?? "-";
        },
      },
      {
        title: "托数",
        width: 50,
        render: (_: unknown, row: BillingStatementOrder) => {
          const el = row.elements as { palletCount?: number } | undefined;
          return el?.palletCount ?? "-";
        },
      },
    ],
    [],
  );

  const lineColumns = useMemo(
    () => [
      {
        title: "分类",
        dataIndex: "category",
        width: 100,
        render: (v: string) => (v ? <Tag>{categoryLabel(v)}</Tag> : "-"),
      },
      { title: "费用名称", dataIndex: "feeName", ellipsis: true, width: 120 },
      {
        title: "关联单号",
        width: 130,
        ellipsis: true,
        render: (_: unknown, row: BillingStatementLine) => {
          const el = row.elements as { orderNo?: string } | undefined;
          return el?.orderNo ?? "库存/storage";
        },
      },
      { title: "单位", dataIndex: "billingUnit", width: 70 },
      { title: "数量", dataIndex: "quantity", width: 70 },
      {
        title: "单价",
        dataIndex: "unitPrice",
        width: 80,
        render: (v: number) => `¥${Number(v).toFixed(2)}`,
      },
      {
        title: "金额",
        dataIndex: "amount",
        width: 90,
        render: (v: number) => <strong>¥{Number(v).toFixed(2)}</strong>,
      },
      { title: "公式", dataIndex: "formula", ellipsis: true },
    ],
    [],
  );

  const billableColumns = useMemo(
    () => [
      {
        title: "类型",
        dataIndex: "orderType",
        width: 70,
        render: (v: string) => (v === "INBOUND" ? "入库" : "出库"),
      },
      { title: "订单编号", dataIndex: "orderNo" },
      { title: "状态", dataIndex: "status", width: 100 },
      { title: "客户", dataIndex: "customerName", ellipsis: true },
    ],
    [],
  );

  const profit = detail ? Number(detail.totalAmount) - Number(detail.totalCost) : 0;

  const categorySummary = useMemo(() => {
    if (!detail?.lines?.length) return [];
    const map = new Map<string, number>();
    for (const line of detail.lines) {
      const key = line.category ?? "OTHER";
      map.set(key, (map.get(key) ?? 0) + Number(line.amount));
    }
    return Array.from(map.entries()).map(([cat, amt]) => ({
      category: cat,
      amount: amt,
    }));
  }, [detail?.lines]);

  return (
    <div className="page-fill">
      <ResizableSplit
        className="resizable-split-fill"
        defaultLeftPct={32}
        minLeftPx={280}
        minRightPx={520}
        left={
          <Card
            className="panel-fill-card"
            title="费用单列表"
            extra={
              <Button icon={<ReloadOutlined />} onClick={loadStatements} />
            }
          >
            <Card size="small" title="新建费用单" style={{ marginBottom: 12 }}>
              <Form form={form} layout="vertical" size="small">
                <Form.Item name="ownerId" label="货主" rules={[{ required: true }]}>
                  <RelatedDataSelect
                    placeholder="选择货主"
                    items={owners}
                    config={ENTITY_SELECT.owner}
                  />
                </Form.Item>
                <Form.Item name="customerId" label="客户">
                  <RelatedDataSelect
                    allowClear
                    placeholder="选择客户（可选）"
                    items={customers}
                    config={ENTITY_SELECT.customer}
                  />
                </Form.Item>
                <Form.Item name="period" label="计费周期">
                  <DatePicker.RangePicker style={{ width: "100%" }} />
                </Form.Item>
                <Form.Item name="billingMode" label="库存计费方式" initialValue="T+0">
                  <Select
                    options={[
                      { value: "T+0", label: "T+0 当日变动影响当日" },
                      { value: "T+1", label: "T+1 当日出库不影响当日存储费" },
                    ]}
                  />
                </Form.Item>
                <Form.Item name="remark" label="备注">
                  <Input />
                </Form.Item>
                <Button type="primary" icon={<PlusOutlined />} block onClick={handleCreate}>
                  生成费用单编号
                </Button>
              </Form>
            </Card>
            <FlexTableHost>
              {(scrollY) => (
                <Table
                  rowKey="id"
                  size="small"
                  loading={loading}
                  dataSource={statements}
                  columns={statementColumns}
                  pagination={false}
                  scroll={{ y: scrollY }}
                  onRow={(record) => ({
                    onClick: () => setSelectedId(record.id),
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
            title={detail ? `费用单 ${detail.statementNo}` : "费用单详情"}
            extra={
              detail && (
                <Space>
                  <Button icon={<EyeOutlined />} onClick={handleStoragePreview}>
                    存储费预览
                  </Button>
                  {detail.status !== "CONFIRMED" && (
                    <>
                      <Button icon={<LinkOutlined />} onClick={openBindModal}>
                        绑定订单
                      </Button>
                      <Button
                        type="primary"
                        icon={<CalculatorOutlined />}
                        loading={calculating}
                        onClick={handleCalculate}
                      >
                        自动计费
                      </Button>
                    </>
                  )}
                  {detail.status === "CALCULATED" && (
                    <Button type="primary" icon={<CheckOutlined />} onClick={handleConfirm}>
                      确认账单
                    </Button>
                  )}
                </Space>
              )
            }
          >
            {!detail ? (
              <Typography.Text type="secondary">请选择或新建费用单</Typography.Text>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 16, height: "100%" }}>
                <Descriptions size="small" column={4} bordered>
                  <Descriptions.Item label="状态">
                    <Tag color={statusColor(detail.status)}>{statusLabel(detail.status)}</Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="绑定订单">{detail.orderCount}</Descriptions.Item>
                  <Descriptions.Item label="应收合计">
                    ¥{Number(detail.totalAmount).toFixed(2)}
                  </Descriptions.Item>
                  <Descriptions.Item label="成本合计">
                    ¥{Number(detail.totalCost).toFixed(2)}
                  </Descriptions.Item>
                  <Descriptions.Item label="毛利">
                    <span style={{ color: profit >= 0 ? "#389e0d" : "#cf1322" }}>
                      ¥{profit.toFixed(2)}
                    </span>
                  </Descriptions.Item>
                  <Descriptions.Item label="计费方式">{detail.billingMode}</Descriptions.Item>
                  <Descriptions.Item label="计费时间">
                    {detail.calculatedAt
                      ? new Date(detail.calculatedAt).toLocaleString("zh-CN")
                      : "-"}
                  </Descriptions.Item>
                  <Descriptions.Item label="备注">{detail.remark ?? "-"}</Descriptions.Item>
                </Descriptions>

                {categorySummary.length > 0 && (
                  <Space wrap>
                    {categorySummary.map((item) => (
                      <Tag key={item.category} color="purple">
                        {categoryLabel(item.category)}：¥{item.amount.toFixed(2)}
                      </Tag>
                    ))}
                  </Space>
                )}

                <Card size="small" title="绑定的进出仓订单" style={{ flex: "0 0 auto" }}>
                  <Table
                    rowKey="id"
                    size="small"
                    dataSource={detail.orders ?? []}
                    columns={orderColumns}
                    pagination={false}
                    scroll={{ y: 120 }}
                  />
                </Card>

                <Card size="small" title="费用明细（自动计费结果）" style={{ flex: 1, minHeight: 0 }}>
                  <FlexTableHost>
                    {(scrollY) => (
                      <Table
                        rowKey="id"
                        size="small"
                        dataSource={detail.lines ?? []}
                        columns={lineColumns}
                        pagination={false}
                        scroll={{ y: scrollY }}
                        summary={(pageData: readonly BillingStatementLine[]) => {
                          const total = pageData.reduce((s, r) => s + Number(r.amount), 0);
                          return (
                            <Table.Summary.Row>
                              <Table.Summary.Cell index={0} colSpan={4}>
                                <strong>合计</strong>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={1}>
                                <strong>¥{total.toFixed(2)}</strong>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={2} />
                            </Table.Summary.Row>
                          );
                        }}
                      />
                    )}
                  </FlexTableHost>
                </Card>
              </div>
            )}
          </Card>
        }
      />

      <Modal
        title="存储费预览（按计费周期 × 库存快照）"
        open={storagePreviewOpen}
        onCancel={() => setStoragePreviewOpen(false)}
        footer={null}
        width={720}
      >
        {storagePreview && (
          <>
            <Descriptions size="small" column={3} bordered style={{ marginBottom: 12 }}>
              <Descriptions.Item label="计费天数">
                {String(storagePreview.snapshot.billingDays ?? 1)}
              </Descriptions.Item>
              <Descriptions.Item label="托盘数">
                {String(storagePreview.snapshot.palletCount ?? 0)}
              </Descriptions.Item>
              <Descriptions.Item label="箱数">
                {String(storagePreview.snapshot.cartonCount ?? 0)}
              </Descriptions.Item>
              <Descriptions.Item label="货类">
                {String(storagePreview.snapshot.cargoClass ?? "-")}
              </Descriptions.Item>
              <Descriptions.Item label="最长库龄">
                {String(storagePreview.snapshot.maxAgeDays ?? 0)} 天
              </Descriptions.Item>
              <Descriptions.Item label="库龄档">
                {String(storagePreview.snapshot.agingLabel ?? "-")}
              </Descriptions.Item>
            </Descriptions>
            <Table
              rowKey={(_, i) => String(i)}
              size="small"
              dataSource={storagePreview.lines}
              columns={lineColumns}
              pagination={false}
              summary={() => (
                <Table.Summary.Row>
                  <Table.Summary.Cell index={0} colSpan={5}>
                    <strong>存储费合计</strong>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={1}>
                    <strong>¥{storagePreview.totalAmount.toFixed(2)}</strong>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={2} />
                </Table.Summary.Row>
              )}
            />
          </>
        )}
      </Modal>

      <Modal
        title="绑定进出仓订单"
        open={bindModalOpen}
        onCancel={() => setBindModalOpen(false)}
        onOk={handleBind}
        width={720}
        okText={`绑定 ${selectedOrderKeys.length} 个订单`}
      >
        <Table
          rowKey={(r: BillableOrder) => `${r.orderType}:${r.orderId}`}
          size="small"
          dataSource={billableOrders}
          columns={billableColumns}
          pagination={{ pageSize: 8 }}
          rowSelection={{
            selectedRowKeys: selectedOrderKeys,
            onChange: (keys) => setSelectedOrderKeys(keys as string[]),
          }}
        />
      </Modal>
    </div>
  );
}
