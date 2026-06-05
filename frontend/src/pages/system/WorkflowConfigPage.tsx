import { useEffect, useState } from 'react';
import { Button, Card, Descriptions, Space, Table, Tag, message } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { workflowApi, type WorkflowDefinition } from '../../auth/api';

export default function WorkflowConfigPage() {
  const [defs, setDefs] = useState<WorkflowDefinition[]>([]);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState<WorkflowDefinition | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await workflowApi.listDefinitions();
      setDefs(res.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <Card
      title="审批流配置"
      extra={<Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>}
    >
      <Table
        rowKey="id"
        loading={loading}
        dataSource={defs}
        columns={[
          { title: '编号', dataIndex: 'code', render: (v) => <code>{v}</code> },
          { title: '名称', dataIndex: 'name' },
          { title: '模块', dataIndex: 'module' },
          {
            title: '状态',
            dataIndex: 'isActive',
            render: (v: boolean) => (v ? <Tag color="green">启用</Tag> : <Tag>停用</Tag>),
          },
          { title: '节点数', render: (_, r) => r.nodes.length },
          {
            title: '操作',
            render: (_, r) => (
              <Button size="small" onClick={() => setExpanded(r)}>查看节点</Button>
            ),
          },
        ]}
        expandable={{
          expandedRowRender: (r) => (
            <Table
              size="small"
              pagination={false}
              rowKey="id"
              dataSource={r.nodes}
              columns={[
                { title: '节点', dataIndex: 'nodeKey' },
                { title: '名称', dataIndex: 'name' },
                { title: '审批人规则', dataIndex: 'assigneeRule' },
                { title: 'SLA(小时)', dataIndex: 'slaHours' },
              ]}
            />
          ),
        }}
      />

      {expanded && (
        <Card type="inner" title={`${expanded.code} — ${expanded.name}`} style={{ marginTop: 16 }}>
          <Descriptions column={1} size="small">
            <Descriptions.Item label="触发条件">{expanded.triggerCondition}</Descriptions.Item>
            <Descriptions.Item label="描述">{expanded.description}</Descriptions.Item>
          </Descriptions>
          <Space style={{ marginTop: 8 }}>
            <Button size="small" onClick={() => setExpanded(null)}>关闭</Button>
          </Space>
        </Card>
      )}
    </Card>
  );
}
