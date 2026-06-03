import { useCallback, useEffect, useState } from "react";
import {
  Card,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Tree,
  Typography,
  message,
} from "antd";
import type { DataNode } from "antd/es/tree";
import { AddButton, CreateButton, RefreshButton } from "../../components/ActionIconButtons";
import { masterApi, type OrgTreeRegion } from "./api";

const ZONE_TYPES = [
  "收货区", "发货区", "存储区", "拣货区", "不良品区",
  "耗材区", "待检区", "分装区", "停车区",
];

type AddKind = "region" | "warehouse" | "compartment" | "zone" | "location";

export default function OrgTreePage() {
  const [tree, setTree] = useState<OrgTreeRegion[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [addKind, setAddKind] = useState<AddKind>("region");
  const [parentCtx, setParentCtx] = useState<Record<string, string>>({});
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await masterApi.getOrgTree();
      setTree(res.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function openAdd(kind: AddKind, ctx: Record<string, string> = {}) {
    setAddKind(kind);
    setParentCtx(ctx);
    form.resetFields();
    if (kind === "zone") form.setFieldValue("zoneType", "存储区");
    if (kind === "location") {
      form.setFieldsValue({ aisle: "01", bay: "02", level: "03" });
    }
    setModalOpen(true);
  }

  async function handleSubmit() {
    const v = await form.validateFields();
    try {
      switch (addKind) {
        case "region":
          await masterApi.createRegion({ code: v.code, name: v.name });
          break;
        case "warehouse":
          await masterApi.createWarehouse({
            regionId: parentCtx.regionId,
            code: v.code,
            name: v.name,
          });
          break;
        case "compartment":
          await masterApi.createCompartment({
            warehouseId: parentCtx.warehouseId,
            code: v.code,
            name: v.name,
          });
          break;
        case "zone":
          await masterApi.createZone({
            compartmentId: parentCtx.compartmentId,
            code: v.code,
            name: v.name,
            zoneType: v.zoneType,
          });
          break;
        case "location":
          await masterApi.createLocation({
            zoneId: parentCtx.zoneId,
            compartmentId: parentCtx.compartmentId,
            aisle: v.aisle,
            bay: v.bay,
            level: v.level,
          });
          break;
      }
      message.success("创建成功");
      setModalOpen(false);
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  const treeData: DataNode[] = tree.map((r) => ({
    key: `region-${r.id}`,
    title: (
      <Space>
        <span>{r.code} {r.name}</span>
        <CreateButton title="新建仓库" onClick={() => openAdd("warehouse", { regionId: r.id })} />
      </Space>
    ),
    children: r.warehouses.map((w) => ({
      key: `warehouse-${w.id}`,
      title: (
        <Space>
          <span>{w.code} {w.name}</span>
          <CreateButton title="新建仓间" onClick={() => openAdd("compartment", { warehouseId: w.id })} />
        </Space>
      ),
      children: w.compartments.map((c) => ({
        key: `compartment-${c.id}`,
        title: (
          <Space>
            <span>{c.code} {c.name}</span>
            <CreateButton title="新建库区" onClick={() => openAdd("zone", { compartmentId: c.id })} />
          </Space>
        ),
        children: c.zones.map((z) => ({
          key: `zone-${z.id}`,
          title: (
            <Space>
              <span>{z.name} ({z.zoneType})</span>
              <CreateButton
                title="新建库位"
                onClick={() => openAdd("location", { zoneId: z.id, compartmentId: c.id })}
              />
            </Space>
          ),
          children: z.locations.map((loc) => ({
            key: `loc-${loc.id}`,
            title: <Typography.Text code>{loc.code}</Typography.Text>,
            isLeaf: true,
          })),
        })),
      })),
    })),
  }));

  const modalTitle: Record<AddKind, string> = {
    region: "新建大区",
    warehouse: "新建仓库",
    compartment: "新建仓间",
    zone: "新建库区",
    location: "新建库位",
  };

  return (
    <Card
      title="组织架构"
      extra={
        <Space>
          <RefreshButton title="刷新" onClick={load} loading={loading} />
          <AddButton title="新建大区" onClick={() => openAdd("region")} />
        </Space>
      }
    >
      <Typography.Paragraph type="secondary">
        库位编码规则：{"{大区简码}{仓库简码}-{仓间}-{排}-{列}-{层}"}，例 SHSJ-A1-01-02-03
      </Typography.Paragraph>
      <Tree showLine treeData={treeData} defaultExpandAll />
      <Modal
        title={modalTitle[addKind]}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={handleSubmit}
      >
        <Form form={form} layout="vertical">
          {(addKind === "region" || addKind === "warehouse" || addKind === "compartment" || addKind === "zone") && (
            <>
              <Form.Item name="code" label="编码" rules={[{ required: true }]}>
                <Input placeholder={addKind === "region" ? "SH" : addKind === "warehouse" ? "SJ" : addKind === "compartment" ? "A1" : "STG"} />
              </Form.Item>
              <Form.Item name="name" label="名称" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </>
          )}
          {addKind === "zone" && (
            <Form.Item name="zoneType" label="库区类型" rules={[{ required: true }]}>
              <Select options={ZONE_TYPES.map((t) => ({ value: t, label: t }))} />
            </Form.Item>
          )}
          {addKind === "location" && (
            <>
              <Form.Item name="aisle" label="排" rules={[{ required: true }]}>
                <Input placeholder="01" />
              </Form.Item>
              <Form.Item name="bay" label="列" rules={[{ required: true }]}>
                <Input placeholder="02" />
              </Form.Item>
              <Form.Item name="level" label="层" rules={[{ required: true }]}>
                <Input placeholder="03" />
              </Form.Item>
            </>
          )}
        </Form>
      </Modal>
    </Card>
  );
}
