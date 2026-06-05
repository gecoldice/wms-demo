import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Form, Input, Modal, Space, Tree, message } from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import type { DataNode } from 'antd/es/tree';
import { procurementApi, type MaterialCategory } from './api';

function toTreeNodes(cats: MaterialCategory[]): DataNode[] {
  return cats.map((c) => ({
    key: c.id,
    title: `${c.code} ${c.name}`,
    children: c.children?.length ? toTreeNodes(c.children) : undefined,
    isLeaf: !c.children?.length,
  }));
}

export default function MaterialCategoryPage() {
  const [tree, setTree] = useState<MaterialCategory[]>([]);
  const [flat, setFlat] = useState<MaterialCategory[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    try {
      const res = await procurementApi.listCategories(true);
      setTree(res.data);
      const flatten = (nodes: MaterialCategory[], out: MaterialCategory[] = []) => {
        for (const n of nodes) {
          out.push(n);
          if (n.children) flatten(n.children, out);
        }
        return out;
      };
      setFlat(flatten(res.data));
    } catch (e) {
      message.error(String(e));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function seedPresets() {
    try {
      const res = await procurementApi.seedCategories();
      message.success(`已初始化 ${res.data.seeded} 个分类`);
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  async function handleCreate() {
    try {
      const values = await form.validateFields();
      await procurementApi.createCategory({
        ...values,
        parentId: selectedId,
        level: selectedId ? (flat.find((c) => c.id === selectedId)?.level ?? 0) + 1 : 1,
      });
      message.success('分类已创建');
      setModalOpen(false);
      form.resetFields();
      load();
    } catch (e) {
      if (e && typeof e === 'object' && 'errorFields' in e) return;
      message.error(String(e));
    }
  }

  return (
    <Card
      title="物料分类"
      extra={
        <Space>
          <Button onClick={seedPresets}>初始化预置分类</Button>
          <Button icon={<ReloadOutlined />} onClick={load} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
            新增{selectedId ? '子分类' : '一级分类'}
          </Button>
        </Space>
      }
    >
      <Tree
        showLine
        treeData={toTreeNodes(tree)}
        onSelect={(keys) => setSelectedId(keys[0] as string)}
        style={{ minHeight: 400 }}
      />
      <Modal title="新增分类" open={modalOpen} onOk={handleCreate} onCancel={() => setModalOpen(false)}>
        <Form form={form} layout="vertical">
          <Form.Item name="code" label="分类编码" rules={[{ required: true }]}>
            <Input placeholder="如 PKG" />
          </Form.Item>
          <Form.Item name="name" label="分类名称" rules={[{ required: true }]}>
            <Input placeholder="如 包装材料" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
