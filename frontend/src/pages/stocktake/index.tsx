import { useCallback, useEffect, useState } from "react";
import { EyeOutlined } from "@ant-design/icons";
import {
  AddButton,
  CloseButton,
  ConfirmButton,
  CountEntryButton,
  LockButton,
} from "../../components/ActionIconButtons";
import RelatedDataSelect, { ENTITY_SELECT } from "../../components/RelatedDataSelect";
import { masterApi, type Owner, type Warehouse } from "../master/api";
import { getToken } from "../../auth/api";
import {
  Button,
  Card,
  Form,
  InputNumber,
  message,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";

const API = "/api";

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${text}`);
  return JSON.parse(text) as T;
}

type StocktakeLine = {
  id: string;
  inventoryId?: string;
  locationId?: string;
  systemQty: string;
  countedQty?: string | null;
  inventory?: {
    location?: { code: string };
    sku?: { materialNo: string; nameCn: string };
  };
};

type Stocktake = {
  id: string;
  stocktakeNo: string;
  type: string;
  status: string;
  freezeAllocation: boolean;
  ownerId: string;
  warehouseId: string;
  lines: StocktakeLine[];
};

const TYPE_LABEL: Record<string, string> = {
  SIMPLE: "简单盘点",
  DYNAMIC: "动态盘点",
  FULL: "全盘",
};

const STATUS_COLOR: Record<string, string> = {
  DRAFT: "default",
  FROZEN: "orange",
  COUNTING: "processing",
  COMPLETED: "success",
  CANCELLED: "error",
};

export default function StocktakePage() {
  const [owners, setOwners] = useState<Owner[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [list, setList] = useState<Stocktake[]>([]);
  const [detail, setDetail] = useState<Stocktake | null>(null);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [countOpen, setCountOpen] = useState(false);
  const [form] = Form.useForm();
  const [countForm] = Form.useForm();

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<{ data: Stocktake[] }>("/stocktakes");
      setList(res.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadList();
    Promise.all([masterApi.listOwners(), masterApi.listWarehouses()])
      .then(([o, w]) => {
        setOwners(o.data);
        setWarehouses(w.data);
      })
      .catch(() => {});
  }, [loadList]);

  const openDetail = async (id: string) => {
    try {
      const res = await api<{ data: Stocktake }>(`/stocktakes/${id}`);
      setDetail(res.data);
    } catch (e) {
      message.error(String(e));
    }
  };

  const handleCreate = async () => {
    try {
      const v = await form.validateFields();
      const mats = Array.isArray(v.materialNo) ? v.materialNo : v.materialNo ? [v.materialNo] : [];
      await api("/stocktakes", "POST", {
        ownerId: v.ownerId,
        warehouseId: v.warehouseId,
        type: v.type,
        scope: mats.length ? { ownerMaterialNos: mats } : undefined,
        dynamicDays: v.dynamicDays,
      });
      message.success("盘点单已创建");
      setCreateOpen(false);
      form.resetFields();
      loadList();
    } catch (e) {
      message.error(String(e));
    }
  };

  const handleFreeze = async () => {
    if (!detail) return;
    try {
      const res = await api<{ data: Stocktake }>(`/stocktakes/${detail.id}/freeze`, "POST");
      setDetail(res.data);
      message.success("已冻结分配");
      loadList();
    } catch (e) {
      message.error(String(e));
    }
  };

  const handleCount = async () => {
    if (!detail) return;
    try {
      const v = await countForm.validateFields();
      const lines = detail.lines.map((l) => ({
        lineId: l.id,
        countedQty: v[`qty_${l.id}`] ?? Number(l.systemQty),
      }));
      const res = await api<{ data: Stocktake }>(`/stocktakes/${detail.id}/count`, "POST", {
        lines,
      });
      setDetail(res.data);
      setCountOpen(false);
      message.success("实盘数已提交");
      loadList();
    } catch (e) {
      message.error(String(e));
    }
  };

  const handleComplete = async () => {
    if (!detail) return;
    try {
      await api(`/stocktakes/${detail.id}/complete`, "POST", {});
      message.success("盘点完成，差异已走调整单");
      setDetail(null);
      loadList();
    } catch (e) {
      message.error(String(e));
    }
  };

  return (
    <Space direction="vertical" style={{ width: "100%" }} size="large">
      <Card
        title="盘点"
        extra={
          <AddButton title="新建盘点" onClick={() => setCreateOpen(true)} />
        }
      >
        <Table
          rowKey="id"
          loading={loading}
          dataSource={list}
          columns={[
            { title: "单号", dataIndex: "stocktakeNo" },
            {
              title: "类型",
              dataIndex: "type",
              render: (t: string) => TYPE_LABEL[t] ?? t,
            },
            {
              title: "状态",
              dataIndex: "status",
              render: (s: string) => <Tag color={STATUS_COLOR[s]}>{s}</Tag>,
            },
            {
              title: "冻结分配",
              dataIndex: "freezeAllocation",
              render: (v: boolean) => (v ? "是" : "否"),
            },
            {
              title: "行数",
              render: (_: unknown, r: Stocktake) => r.lines?.length ?? 0,
            },
            {
              title: "操作",
              render: (_: unknown, r: Stocktake) => (
                <Button type="link" icon={<EyeOutlined />} title="详情" onClick={() => openDetail(r.id)}>
                  详情
                </Button>
              ),
            },
          ]}
        />
      </Card>

      {detail && (
        <Card
          title={`盘点详情 · ${detail.stocktakeNo}`}
          extra={
            <Space>
              {detail.status === "DRAFT" && !detail.freezeAllocation && (
                <LockButton title="冻结分配" onClick={handleFreeze} />
              )}
              {["DRAFT", "FROZEN", "COUNTING"].includes(detail.status) &&
                detail.lines.length > 0 && (
                  <CountEntryButton title="录入实盘" onClick={() => setCountOpen(true)} />
                )}
              {detail.status === "COUNTING" && (
                <ConfirmButton title="完成（差异走调整单）" onClick={handleComplete} />
              )}
              <CloseButton title="关闭" onClick={() => setDetail(null)} />
            </Space>
          }
        >
          <Typography.Paragraph>
            类型：{TYPE_LABEL[detail.type]} · 状态：{detail.status}
            {detail.freezeAllocation && " · 分配已冻结"}
          </Typography.Paragraph>
          <Table
            rowKey="id"
            size="small"
            dataSource={detail.lines}
            columns={[
              {
                title: "库位",
                render: (_: unknown, r: StocktakeLine) =>
                  r.inventory?.location?.code ?? r.locationId,
              },
              {
                title: "物料",
                render: (_: unknown, r: StocktakeLine) =>
                  r.inventory?.sku?.materialNo ?? "-",
              },
              { title: "账面", dataIndex: "systemQty" },
              { title: "实盘", dataIndex: "countedQty", render: (v) => v ?? "-" },
              {
                title: "差异",
                render: (_: unknown, r: StocktakeLine) => {
                  if (r.countedQty == null) return "-";
                  const d = Number(r.countedQty) - Number(r.systemQty);
                  if (Math.abs(d) < 0.000001) return "0";
                  return d > 0 ? `+${d}` : String(d);
                },
              },
            ]}
          />
        </Card>
      )}

      <Modal title="新建盘点" open={createOpen} onOk={handleCreate} onCancel={() => setCreateOpen(false)}>
        <Form form={form} layout="vertical">
          <Form.Item name="ownerId" label="货主" rules={[{ required: true }]}>
            <RelatedDataSelect items={owners} config={ENTITY_SELECT.owner} />
          </Form.Item>
          <Form.Item name="warehouseId" label="仓库" rules={[{ required: true }]}>
            <RelatedDataSelect items={warehouses} config={ENTITY_SELECT.warehouse} />
          </Form.Item>
          <Form.Item name="type" label="类型" rules={[{ required: true }]} initialValue="SIMPLE">
            <Select
              options={[
                { value: "SIMPLE", label: "简单盘点" },
                { value: "DYNAMIC", label: "动态盘点" },
                { value: "FULL", label: "全盘" },
              ]}
            />
          </Form.Item>
          <Form.Item name="materialNo" label="物料范围（简单盘）">
            <Select mode="tags" placeholder="货主物料号，如 M001" />
          </Form.Item>
          <Form.Item name="dynamicDays" label="动碰天数（动态盘）" initialValue={7}>
            <InputNumber min={1} style={{ width: "100%" }} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="录入实盘" open={countOpen} onOk={handleCount} onCancel={() => setCountOpen(false)} width={640}>
        <Form form={countForm} layout="vertical">
          {detail?.lines.map((l) => (
            <Form.Item
              key={l.id}
              name={`qty_${l.id}`}
              label={`${l.inventory?.location?.code ?? ""} ${l.inventory?.sku?.materialNo ?? ""} (账面 ${l.systemQty})`}
              initialValue={Number(l.systemQty)}
            >
              <InputNumber min={0} style={{ width: "100%" }} />
            </Form.Item>
          ))}
        </Form>
      </Modal>
    </Space>
  );
}
