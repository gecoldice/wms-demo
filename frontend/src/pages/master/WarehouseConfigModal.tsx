import { useEffect } from "react";
import {
  Button,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Space,
  Table,
} from "antd";
import { MinusOutlined, PlusOutlined } from "@ant-design/icons";
import type { OrgConfigInfo, WarehouseContact } from "./warehouse-config-meta";
import { DEFAULT_ORG_CONFIG } from "./warehouse-config-meta";
import type { AreaSummary } from "./warehouse-stats";

interface WarehouseConfigModalProps {
  open: boolean;
  title: string;
  config: OrgConfigInfo;
  areaSummary?: AreaSummary;
  onSave: (config: OrgConfigInfo) => void;
  onClose: () => void;
}

export default function WarehouseConfigModal({
  open,
  title,
  config,
  areaSummary,
  onSave,
  onClose,
}: WarehouseConfigModalProps) {
  const [form] = Form.useForm<OrgConfigInfo & { contacts: WarehouseContact[] }>();

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        ...DEFAULT_ORG_CONFIG,
        ...config,
        contacts: config.contacts.length ? config.contacts : [{ name: "", title: "", contact: "" }],
        forklifts: config.forklifts.length ? config.forklifts : DEFAULT_ORG_CONFIG.forklifts,
      });
    }
  }, [open, config, form]);

  async function handleOk() {
    const v = await form.validateFields();
    onSave({
      contacts: (v.contacts ?? []).filter((c) => c.name || c.title || c.contact),
      staffCustomerService: v.staffCustomerService ?? 0,
      staffOnSite: v.staffOnSite ?? 0,
      forklifts: (v.forklifts ?? []).filter((f) => f.name),
      otherEquipment: (v.otherEquipment ?? []).filter((e) => e.name),
    });
    onClose();
  }

  return (
    <Modal
      title={title}
      open={open}
      onOk={handleOk}
      onCancel={onClose}
      width={720}
      destroyOnClose
      okText="保存"
      cancelText="取消"
    >
      {areaSummary && (
        <>
          <div style={{ marginBottom: 12, color: "rgba(0,0,0,0.65)" }}>
            面积汇总：总面积 {areaSummary.totalAreaSqm} ㎡，总托位 {areaSummary.totalPallets}，
            可用面积 {areaSummary.availableAreaSqm} ㎡，可用托位 {areaSummary.availablePallets}
            （共 {areaSummary.compartmentCount} 个仓间）
          </div>
          <Divider style={{ margin: "12px 0" }} />
        </>
      )}

      <Form form={form} layout="vertical">
        <Form.List name="contacts">
          {(fields, { add, remove }) => (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <strong>联系人</strong>
                <Button type="link" size="small" icon={<PlusOutlined />} onClick={() => add({ name: "", title: "", contact: "" })}>
                  添加
                </Button>
              </div>
              {fields.map((field) => (
                <Space key={field.key} align="start" style={{ display: "flex", marginBottom: 8 }}>
                  <Form.Item {...field} name={[field.name, "name"]} label="联系人" style={{ marginBottom: 0 }}>
                    <Input placeholder="姓名" style={{ width: 120 }} />
                  </Form.Item>
                  <Form.Item {...field} name={[field.name, "title"]} label="职级" style={{ marginBottom: 0 }}>
                    <Input placeholder="职级" style={{ width: 100 }} />
                  </Form.Item>
                  <Form.Item {...field} name={[field.name, "contact"]} label="联系方式" style={{ marginBottom: 0 }}>
                    <Input placeholder="电话/邮箱" style={{ width: 160 }} />
                  </Form.Item>
                  {fields.length > 1 && (
                    <Button type="text" danger icon={<MinusOutlined />} onClick={() => remove(field.name)} style={{ marginTop: 30 }} />
                  )}
                </Space>
              ))}
            </>
          )}
        </Form.List>

        <Divider style={{ margin: "12px 0" }} />
        <strong>人员</strong>
        <Space style={{ marginTop: 8 }}>
          <Form.Item name="staffCustomerService" label="客服">
            <InputNumber min={0} />
          </Form.Item>
          <Form.Item name="staffOnSite" label="现场">
            <InputNumber min={0} />
          </Form.Item>
        </Space>

        <Divider style={{ margin: "12px 0" }} />
        <Form.List name="forklifts">
          {(fields, { add, remove }) => (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <strong>叉车</strong>
                <Button type="link" size="small" icon={<PlusOutlined />} onClick={() => add({ name: "", count: 0 })}>
                  添加
                </Button>
              </div>
              <Table
                size="small"
                pagination={false}
                dataSource={fields.map((f) => ({ key: f.key, field: f }))}
                columns={[
                  {
                    title: "类型",
                    render: (_, { field }) => (
                      <Form.Item name={[field.name, "name"]} style={{ marginBottom: 0 }}>
                        <Input placeholder="如：平衡重、高叉" />
                      </Form.Item>
                    ),
                  },
                  {
                    title: "数量",
                    width: 100,
                    render: (_, { field }) => (
                      <Form.Item name={[field.name, "count"]} style={{ marginBottom: 0 }}>
                        <InputNumber min={0} style={{ width: "100%" }} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: "",
                    width: 48,
                    render: (_, { field }) =>
                      fields.length > 1 ? (
                        <Button type="text" danger icon={<MinusOutlined />} onClick={() => remove(field.name)} />
                      ) : null,
                  },
                ]}
              />
            </>
          )}
        </Form.List>

        <Divider style={{ margin: "12px 0" }} />
        <Form.List name="otherEquipment">
          {(fields, { add, remove }) => (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <strong>其他设备</strong>
                <Button type="link" size="small" icon={<PlusOutlined />} onClick={() => add({ name: "", count: 0 })}>
                  添加
                </Button>
              </div>
              {fields.length === 0 ? (
                <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add({ name: "", count: 0 })}>
                  添加设备
                </Button>
              ) : (
                fields.map((field) => (
                  <Space key={field.key} style={{ display: "flex", marginBottom: 8 }}>
                    <Form.Item name={[field.name, "name"]} style={{ marginBottom: 0 }}>
                      <Input placeholder="设备名称" style={{ width: 160 }} />
                    </Form.Item>
                    <Form.Item name={[field.name, "count"]} style={{ marginBottom: 0 }}>
                      <InputNumber min={0} placeholder="数量" />
                    </Form.Item>
                    <Button type="text" danger icon={<MinusOutlined />} onClick={() => remove(field.name)} />
                  </Space>
                ))
              )}
            </>
          )}
        </Form.List>
      </Form>
    </Modal>
  );
}
