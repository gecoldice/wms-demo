import { useCallback, useEffect, useState } from "react";
import {
  Card,
  Form,
  Input,
  Select,
  Table,
  Tabs,
  message,
} from "antd";
import { AddButton } from "../../components/ActionIconButtons";
import { masterApi, type Customer, type Owner, type Supplier } from "./api";

export default function PartnersPage() {
  const [owners, setOwners] = useState<Owner[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [ownerForm] = Form.useForm();
  const [supplierForm] = Form.useForm();
  const [customerForm] = Form.useForm();

  const load = useCallback(async () => {
    try {
      const [o, s, c] = await Promise.all([
        masterApi.listOwners(),
        masterApi.listSuppliers(),
        masterApi.listCustomers(),
      ]);
      setOwners(o.data);
      setSuppliers(s.data);
      setCustomers(c.data);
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

  async function createCustomer() {
    const v = await customerForm.validateFields();
    await masterApi.createCustomer(v);
    message.success("客户已创建");
    customerForm.resetFields();
    load();
  }

  const ownerOptions = owners.map((o) => ({ value: o.id, label: `${o.code} ${o.name}` }));

  return (
    <Tabs
      items={[
        {
          key: "owners",
          label: "货主",
          children: (
            <Card className="panel-fill-card" title="货主">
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
                  <Select placeholder="货主" style={{ width: 180 }} options={ownerOptions} />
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
                  { title: "货主", render: (_, r) => owners.find((o) => o.id === r.ownerId)?.code ?? r.ownerId },
                  { title: "编码", dataIndex: "code" },
                  { title: "名称", dataIndex: "name" },
                ]}
              />
            </Card>
          ),
        },
        {
          key: "customers",
          label: "客户",
          children: (
            <Card className="panel-fill-card" title="客户">
              <Form form={customerForm} layout="inline" style={{ marginBottom: 16 }}>
                <Form.Item name="ownerId" rules={[{ required: true }]}>
                  <Select placeholder="货主" style={{ width: 180 }} options={ownerOptions} />
                </Form.Item>
                <Form.Item name="code" rules={[{ required: true }]}>
                  <Input placeholder="编码" />
                </Form.Item>
                <Form.Item name="name" rules={[{ required: true }]}>
                  <Input placeholder="名称" />
                </Form.Item>
                <Form.Item>
                  <AddButton title="添加" onClick={createCustomer} />
                </Form.Item>
              </Form>
              <Table
                rowKey="id"
                dataSource={customers}
                pagination={false}
                columns={[
                  { title: "货主", render: (_, r) => owners.find((o) => o.id === r.ownerId)?.code ?? r.ownerId },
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
