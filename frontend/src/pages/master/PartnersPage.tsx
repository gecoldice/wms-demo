import { useCallback, useEffect, useState } from "react";
import {
  Card,
  Form,
  Input,
  Select,
  Table,
  Tabs,
  Alert,
  message,
} from "antd";
import { AddButton } from "../../components/ActionIconButtons";
import RelatedDataSelect, { ENTITY_SELECT } from "../../components/RelatedDataSelect";
import { masterApi, type Owner, type Supplier } from "./api";

export default function PartnersPage() {
  const [owners, setOwners] = useState<Owner[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [ownerForm] = Form.useForm();
  const [supplierForm] = Form.useForm();

  const load = useCallback(async () => {
    try {
      const [o, s] = await Promise.all([
        masterApi.listOwners(),
        masterApi.listSuppliers(),
      ]);
      setOwners(o.data);
      setSuppliers(s.data);
    } catch (e) {
      message.error(String(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function createOwner() {
    const v = await ownerForm.validateFields();
    await masterApi.createOwner(v);
    message.success("货主已创建");
    ownerForm.resetFields();
    load();
  }

  async function createSupplier() {
    const v = await supplierForm.validateFields();
    await masterApi.createSupplier(v);
    message.success("供应商已创建");
    supplierForm.resetFields();
    load();
  }

  const ownerOptions = owners;

  return (
    <Tabs
      items={[
        {
          key: "owners",
          label: "货主（由客户档案同步）",
          children: (
            <Card className="panel-fill-card" title="货主">
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: 16 }}
                message="货主 vs 客户 vs 货权"
                description="货主是库存账册归属（仓储委托方）；客户在「销售中心」维护，创建时自动同步货主。货权转移在「库存 → 货权转移」办理，不改变物理库位，仅变更货主账册。"
              />
              <Form form={ownerForm} layout="inline" style={{ marginBottom: 16 }}>
                <Form.Item name="code" rules={[{ required: true }]}>
                  <Input placeholder="编码 OWN_A" />
                </Form.Item>
                <Form.Item name="name" rules={[{ required: true }]}>
                  <Input placeholder="名称" />
                </Form.Item>
                <Form.Item name="defaultGoodsStatus" initialValue="PENDING_QC">
                  <Select
                    style={{ width: 120 }}
                    options={[
                      { value: "PENDING_QC", label: "待质检" },
                      { value: "GOOD", label: "良好" },
                    ]}
                  />
                </Form.Item>
                <Form.Item>
                  <AddButton title="添加" onClick={createOwner} />
                </Form.Item>
              </Form>
              <Table
                rowKey="id"
                dataSource={owners}
                pagination={false}
                columns={[
                  { title: "编码", dataIndex: "code" },
                  { title: "名称", dataIndex: "name" },
                  { title: "默认货物状态", dataIndex: "defaultGoodsStatus" },
                ]}
              />
            </Card>
          ),
        },
        {
          key: "suppliers",
          label: "供应商",
          children: (
            <Card className="panel-fill-card" title="供应商">
              <Form form={supplierForm} layout="inline" style={{ marginBottom: 16 }}>
                <Form.Item name="ownerId" rules={[{ required: true }]}>
                  <RelatedDataSelect
                    placeholder="货主"
                    style={{ width: 180 }}
                    items={ownerOptions}
                    config={ENTITY_SELECT.owner}
                  />
                </Form.Item>
                <Form.Item name="code" rules={[{ required: true }]}>
                  <Input placeholder="编码" />
                </Form.Item>
                <Form.Item name="name" rules={[{ required: true }]}>
                  <Input placeholder="名称" />
                </Form.Item>
                <Form.Item>
                  <AddButton title="添加" onClick={createSupplier} />
                </Form.Item>
              </Form>
              <Table
                rowKey="id"
                dataSource={suppliers}
                pagination={false}
                columns={[
                  { title: "货主", render: (_, r) => owners.find((o) => o.id === r.ownerId)?.name ?? r.ownerId },
                  { title: "编码", dataIndex: "code" },
                  { title: "名称", dataIndex: "name" },
                ]}
              />
            </Card>
          ),
        },
      ]}
    />
  );
}
