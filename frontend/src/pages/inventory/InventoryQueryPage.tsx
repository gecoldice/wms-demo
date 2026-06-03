import { useCallback, useEffect, useState } from "react";
import {
  Card,
  Col,
  Form,
  Input,
  Row,
  Select,
  Space,
  Table,
  Tag,
  message,
} from "antd";
import AppCollapse from "../../components/AppCollapse";
import { Link } from "react-router-dom";
import { QueryButton, ResetButton } from "../../components/ActionIconButtons";
import { masterApi, type DictItem, type Owner } from "../master/api";
import {
  inventoryApi,
  type InventoryQueryParams,
  type InventoryRow,
} from "./api";

const FILTER_FIELDS: { name: keyof InventoryQueryParams; label: string }[] = [
  { name: "customerOrderNo", label: "客户订单号" },
  { name: "ownerMaterialNo", label: "货主物料号" },
  { name: "batchNo", label: "批号" },
  { name: "nameCn", label: "中文品名" },
  { name: "nameEn", label: "英文品名" },
  { name: "inboundDate", label: "入库日期" },
  { name: "warehouseName", label: "仓库名称" },
  { name: "zoneName", label: "库区名称" },
  { name: "cargoCategory", label: "货物类别" },
  { name: "dgClass", label: "Class" },
  { name: "sbu", label: "SBU" },
  { name: "ub", label: "UB" },
  { name: "purchaseOrderNo", label: "采购单号" },
  { name: "factoryCode", label: "工厂编码" },
  { name: "locationCode", label: "库位编码" },
  { name: "pidNo", label: "PID No" },
  { name: "bondedType", label: "保税性质" },
  { name: "palletSlipNo", label: "托单号" },
  { name: "palletBarcode", label: "托盘条码" },
  { name: "cartonNo", label: "箱号" },
  { name: "accountingNo", label: "核算单号" },
  { name: "expiryDate", label: "失效日期" },
  { name: "controlType", label: "控制类型" },
  { name: "customsDeclarationNo", label: "报关单号" },
  { name: "unNo", label: "UNNo" },
  { name: "ownerBizType", label: "货主业务类型" },
  { name: "ownerCargoType", label: "货主货物类型" },
];

export default function InventoryQueryPage() {
  const [form] = Form.useForm();
  const [owners, setOwners] = useState<Owner[]>([]);
  const [goodsStatuses, setGoodsStatuses] = useState<DictItem[]>([]);
  const [rows, setRows] = useState<InventoryRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([masterApi.listOwners(), masterApi.listDict("goods-status")])
      .then(([o, g]) => {
        setOwners(o.data);
        setGoodsStatuses(g.data);
        if (o.data[0]) form.setFieldValue("ownerId", o.data[0].id);
      })
      .catch((e) => message.error(String(e)));
  }, [form]);

  const search = useCallback(
    async (p = page, ps = pageSize) => {
      const v = await form.validateFields();
      setLoading(true);
      try {
        const res = await inventoryApi.query({
          ...v,
          page: p,
          pageSize: ps,
        });
        setRows(res.data);
        setTotal(res.total);
        setPage(res.page);
        setPageSize(res.pageSize);
      } catch (e) {
        message.error(String(e));
      } finally {
        setLoading(false);
      }
    },
    [form, page, pageSize],
  );

  const columns = [
    { title: "库位", dataIndex: "locationCode", width: 160 },
    { title: "物料号", dataIndex: "ownerMaterialNo", width: 120 },
    { title: "批号", dataIndex: "batchNo", width: 90 },
    { title: "数量", dataIndex: "qty", width: 90 },
    {
      title: "货物状态",
      width: 120,
      render: (_: unknown, r: InventoryRow) => (
        <Space size={4}>
          <span>{r.goodsStatusName}</span>
          {!r.allocatable && <Tag color="red">不可出库</Tag>}
        </Space>
      ),
    },
    { title: "箱号", dataIndex: "cartonNo", width: 100 },
    { title: "托条码", dataIndex: "palletBarcode", width: 110 },
    { title: "客户订单", dataIndex: "customerOrderNo", width: 110 },
    { title: "仓库", dataIndex: "warehouseName", width: 100 },
    { title: "库区", dataIndex: "zoneName", width: 90 },
    {
      title: "操作",
      width: 140,
      render: (_: unknown, r: InventoryRow) => (
        <Space>
          <Link to={`/inventory/transactions?ownerId=${r.ownerId}&inventoryId=${r.id}`}>
            流水
          </Link>
          <Link to={`/inventory/adjust?inventoryId=${r.id}&ownerId=${r.ownerId}`}>
            调整
          </Link>
        </Space>
      ),
    },
  ];

  return (
    <Card
      title="库存查询（全要素）"
      extra={
        <Space>
          <Link to="/inventory/transactions">库存流水</Link>
          <Link to="/inventory/adjust">库存调整</Link>
        </Space>
      }
    >
      <Form form={form} layout="vertical" onFinish={() => search(1, pageSize)}>
        <Row gutter={16} className="query-fields-row">
          <Col>
            <Form.Item
              name="ownerId"
              label="货主"
              rules={[{ required: true, message: "请选择货主" }]}
            >
              <Select
                size="small"
                showSearch
                optionFilterProp="label"
                options={owners.map((o) => ({
                  value: o.id,
                  label: `${o.code} ${o.name}`,
                }))}
              />
            </Form.Item>
          </Col>
          <Col>
            <Form.Item name="goodsStatus" label="货物状态">
              <Select
                allowClear
                size="small"
                showSearch
                optionFilterProp="label"
                options={goodsStatuses.map((g) => ({
                  value: g.code,
                  label: `${g.code} ${g.name ?? ""}`,
                }))}
              />
            </Form.Item>
          </Col>
          <Col className="query-fields-action-col">
            <Form.Item label=" ">
              <Space>
                <QueryButton htmlType="submit" loading={loading} title="查询" />
                <ResetButton title="重置" onClick={() => form.resetFields()} />
              </Space>
            </Form.Item>
          </Col>
        </Row>

        <AppCollapse
          items={[
            {
              key: "filters",
              label: "更多查询要素（docs/02 §4.1）",
              children: (
                <Row gutter={16}>
                  {FILTER_FIELDS.map((f) => (
                    <Col span={6} key={f.name}>
                      <Form.Item name={f.name} label={f.label}>
                        <Input allowClear />
                      </Form.Item>
                    </Col>
                  ))}
                </Row>
              ),
            },
          ]}
        />
      </Form>

      <Table
        style={{ marginTop: 16 }}
        rowKey="id"
        loading={loading}
        dataSource={rows}
        columns={columns}
        scroll={{ x: 1400 }}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          onChange: (p, ps) => search(p, ps),
        }}
      />
    </Card>
  );
}
