import { useEffect, useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  message,
  Space,
  Table,
  Tag,
  Modal,
  Select,
  Switch,
  Popconfirm,
} from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { systemApi, type SystemUser, type Role } from '../../auth/api';
import { useAuth, usePermission } from '../../auth/AuthContext';

export default function UserManagementPage() {
  const { user: currentUser } = useAuth();
  const canEdit = usePermission('system.user.config');
  const [users, setUsers] = useState<SystemUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SystemUser | null>(null);
  const [form] = Form.useForm();
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const [u, r] = await Promise.all([systemApi.listUsers(), systemApi.listRoles()]);
      setUsers(u.data);
      setRoles(r.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ isActive: true, roleIds: [] });
    setModalOpen(true);
  };

  const openEdit = async (record: SystemUser) => {
    const res = await systemApi.getUser(record.id);
    setEditing(res.data);
    form.setFieldsValue({
      username: res.data.username,
      displayName: res.data.displayName,
      isActive: res.data.isActive,
      roleIds: res.data.roleIds ?? [],
    });
    setModalOpen(true);
  };

  const onSave = async () => {
    const values = await form.validateFields();
    try {
      if (editing) {
        const body: Record<string, unknown> = {
          displayName: values.displayName,
          isActive: values.isActive,
          roleIds: values.roleIds,
        };
        if (values.password) body.password = values.password;
        await systemApi.updateUser(editing.id, body);
        message.success('用户已更新');
      } else {
        await systemApi.createUser(values);
        message.success('用户已创建');
      }
      setModalOpen(false);
      load();
    } catch (e) {
      message.error(String(e));
    }
  };

  const onDeactivate = async (id: string) => {
    if (id === currentUser?.id) {
      message.warning('不能禁用当前登录账号');
      return;
    }
    await systemApi.deactivateUser(id);
    message.success('用户已禁用');
    load();
  };

  return (
    <Card
      title="用户管理"
      extra={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
          {canEdit && (
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新建用户</Button>
          )}
        </Space>
      }
    >
      <Table
        rowKey="id"
        loading={loading}
        dataSource={users}
        columns={[
          { title: '用户名', dataIndex: 'username' },
          { title: '姓名', dataIndex: 'displayName' },
          {
            title: '角色',
            render: (_, r) => r.userRoles.map((ur) => (
              <Tag key={ur.role.id}>{ur.role.name}</Tag>
            )),
          },
          {
            title: '状态',
            dataIndex: 'isActive',
            render: (v: boolean) => (v ? <Tag color="green">启用</Tag> : <Tag>禁用</Tag>),
          },
          {
            title: '操作',
            render: (_, r) => (
              <Space>
                {canEdit && <Button size="small" onClick={() => openEdit(r)}>编辑</Button>}
                {canEdit && r.isActive && r.id !== currentUser?.id && (
                  <Popconfirm title="确认禁用？" onConfirm={() => onDeactivate(r.id)}>
                    <Button size="small" danger>禁用</Button>
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]}
        pagination={{ pageSize: 20 }}
      />

      <Modal
        title={editing ? '编辑用户' : '新建用户'}
        open={modalOpen}
        onOk={onSave}
        onCancel={() => setModalOpen(false)}
        width={480}
      >
        <Form form={form} layout="vertical">
          {!editing && (
            <Form.Item name="username" label="用户名" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
          )}
          <Form.Item name="displayName" label="姓名" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item
            name="password"
            label={editing ? '新密码（留空不改）' : '密码'}
            rules={editing ? [] : [{ required: true }]}
          >
            <Input.Password />
          </Form.Item>
          <Form.Item name="roleIds" label="角色">
            <Select mode="multiple" options={roles.map((r) => ({ value: r.id, label: r.name }))} />
          </Form.Item>
          <Form.Item name="isActive" label="启用" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      <div style={{ marginTop: 16 }}>
        <Button type="link" onClick={() => navigate('/system/roles')}>前往角色管理 →</Button>
      </div>
    </Card>
  );
}
