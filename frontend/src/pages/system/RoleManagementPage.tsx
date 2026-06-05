import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Checkbox,
  Collapse,
  Form,
  Input,
  message,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
} from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { systemApi, type Permission, type Role } from '../../auth/api';
import { usePermission } from '../../auth/AuthContext';

export default function RoleManagementPage() {
  const canEdit = usePermission('system.role.config');
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [grouped, setGrouped] = useState<Record<string, Permission[]>>({});
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Role | null>(null);
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [form] = Form.useForm();
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const [r, p] = await Promise.all([systemApi.listRoles(), systemApi.listPermissions()]);
      setRoles(r.data);
      setPermissions(p.data.filter((x) => x.code !== '*'));
      setGrouped(p.grouped);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const collapseItems = useMemo(
    () => Object.entries(grouped)
      .filter(([mod]) => mod !== 'system' || true)
      .map(([mod, perms]) => ({
        key: mod,
        label: `${mod} (${perms.filter((p) => p.code !== '*').length})`,
        children: (
          <Checkbox.Group
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            value={selectedPerms}
            onChange={(v) => setSelectedPerms(v as string[])}
            disabled={!canEdit}
          >
            {perms.filter((p) => p.code !== '*').map((p) => (
              <Checkbox key={p.id} value={p.id}>
                <code>{p.code}</code> — {p.name}
              </Checkbox>
            ))}
          </Checkbox.Group>
        ),
      })),
    [grouped, selectedPerms, canEdit],
  );

  const openCreate = () => {
    setEditing(null);
    setSelectedPerms([]);
    form.resetFields();
    form.setFieldsValue({ clientTypes: ['PC'] });
    setModalOpen(true);
  };

  const openEdit = async (record: Role) => {
    const res = await systemApi.getRole(record.id);
    setEditing(res.data);
    setSelectedPerms(res.data.permissionIds ?? []);
    form.setFieldsValue({
      code: res.data.code,
      name: res.data.name,
      description: res.data.description,
      clientTypes: res.data.clientTypes,
    });
    setModalOpen(true);
  };

  const onSave = async () => {
    const values = await form.validateFields();
    const body = { ...values, permissionIds: selectedPerms };
    try {
      if (editing) {
        await systemApi.updateRole(editing.id, body);
        message.success('角色已更新');
      } else {
        await systemApi.createRole(body);
        message.success('角色已创建');
      }
      setModalOpen(false);
      load();
    } catch (e) {
      message.error(String(e));
    }
  };

  const onDelete = async (id: string) => {
    try {
      await systemApi.deleteRole(id);
      message.success('角色已删除');
      load();
    } catch (e) {
      message.error(String(e));
    }
  };

  return (
    <Card
      title="角色管理"
      extra={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
          {canEdit && (
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新建角色</Button>
          )}
        </Space>
      }
    >
      <Table
        rowKey="id"
        loading={loading}
        dataSource={roles}
        columns={[
          { title: '编码', dataIndex: 'code', render: (v) => <code>{v}</code> },
          { title: '名称', dataIndex: 'name' },
          { title: '描述', dataIndex: 'description', ellipsis: true },
          {
            title: '终端',
            dataIndex: 'clientTypes',
            render: (v: string[]) => v?.map((t) => <Tag key={t}>{t}</Tag>),
          },
          {
            title: '权限数',
            render: (_, r) => r._count?.rolePermissions ?? 0,
          },
          {
            title: '用户数',
            render: (_, r) => r._count?.userRoles ?? 0,
          },
          {
            title: '操作',
            render: (_, r) => (
              <Space>
                <Button size="small" onClick={() => openEdit(r)}>编辑</Button>
                {canEdit && r.code !== 'ADMIN' && (
                  <Popconfirm title="确认删除？" onConfirm={() => onDelete(r.id)}>
                    <Button size="small" danger>删除</Button>
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]}
      />

      <Modal
        title={editing ? '编辑角色' : '新建角色'}
        open={modalOpen}
        onOk={onSave}
        onCancel={() => setModalOpen(false)}
        width={640}
        okButtonProps={{ disabled: !canEdit }}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="code" label="编码" rules={[{ required: true }]}>
            <Input disabled={!!editing} />
          </Form.Item>
          <Form.Item name="name" label="名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="clientTypes" label="终端类型">
            <Select mode="multiple" options={[
              { value: 'PC', label: 'PC' },
              { value: 'PDA', label: 'PDA' },
              { value: 'MINI', label: '小程序' },
            ]} />
          </Form.Item>
          <Form.Item label="权限分配">
            <Collapse items={collapseItems} size="small" />
          </Form.Item>
        </Form>
      </Modal>

      <div style={{ marginTop: 16 }}>
        <Button type="link" onClick={() => navigate('/system/users')}>← 返回用户管理</Button>
      </div>
    </Card>
  );
}
