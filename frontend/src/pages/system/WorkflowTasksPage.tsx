import { useEffect, useState } from 'react';
import { Button, Card, Input, Modal, Space, Table, Tag, message } from 'antd';
import { CheckOutlined, CloseOutlined, ReloadOutlined } from '@ant-design/icons';
import { workflowApi, type WorkflowTask } from '../../auth/api';
import { usePermission } from '../../auth/AuthContext';

export default function WorkflowTasksPage() {
  const canApprove = usePermission('workflow.task.approve');
  const [tasks, setTasks] = useState<WorkflowTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionTask, setActionTask] = useState<{ task: WorkflowTask; action: 'approve' | 'reject' } | null>(null);
  const [comment, setComment] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await workflowApi.listTasks('PENDING');
      setTasks(res.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const submitAction = async () => {
    if (!actionTask) return;
    try {
      if (actionTask.action === 'approve') {
        await workflowApi.approveTask(actionTask.task.id, comment);
        message.success('已审批通过');
      } else {
        await workflowApi.rejectTask(actionTask.task.id, comment);
        message.success('已驳回');
      }
      setActionTask(null);
      setComment('');
      load();
    } catch (e) {
      message.error(String(e));
    }
  };

  return (
    <Card
      title="审批待办"
      extra={<Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>}
    >
      <Table
        rowKey="id"
        loading={loading}
        dataSource={tasks}
        columns={[
          {
            title: '流程',
            render: (_, r) => (
              <span>
                <code>{r.instance.definition.code}</code> {r.instance.definition.name}
              </span>
            ),
          },
          { title: '节点', render: (_, r) => r.node.name },
          {
            title: '摘要',
            ellipsis: true,
            render: (_, r) => {
              const ctx = r.instance.context as Record<string, unknown> | undefined;
              if (ctx?.summary) return String(ctx.summary);
              if (ctx?.batchNo) return `批次 ${ctx.batchNo}`;
              return r.instance.businessType;
            },
          },
          { title: '业务类型', render: (_, r) => r.instance.businessType },
          {
            title: '状态',
            dataIndex: 'status',
            render: (v) => <Tag color="orange">{v}</Tag>,
          },
          {
            title: '截止时间',
            dataIndex: 'dueAt',
            render: (v) => (v ? new Date(v).toLocaleString() : '—'),
          },
          {
            title: '操作',
            render: (_, r) => canApprove ? (
              <Space>
                <Button
                  size="small"
                  type="primary"
                  icon={<CheckOutlined />}
                  onClick={() => { setActionTask({ task: r, action: 'approve' }); setComment(''); }}
                >
                  通过
                </Button>
                <Button
                  size="small"
                  danger
                  icon={<CloseOutlined />}
                  onClick={() => { setActionTask({ task: r, action: 'reject' }); setComment(''); }}
                >
                  驳回
                </Button>
              </Space>
            ) : null,
          },
        ]}
      />

      <Modal
        title={actionTask?.action === 'approve' ? '审批通过' : '审批驳回'}
        open={!!actionTask}
        onOk={submitAction}
        onCancel={() => setActionTask(null)}
      >
        <Input.TextArea
          rows={3}
          placeholder="审批意见"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </Modal>
    </Card>
  );
}
