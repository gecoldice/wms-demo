import { useEffect, useState } from 'react';
import { Button, Card, Table, message } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { auditApi } from '../../auth/api';

export default function AuditLogPage() {
  const [logs, setLogs] = useState<unknown[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);

  const load = async (p = page) => {
    setLoading(true);
    try {
      const res = await auditApi.listLogs(p);
      setLogs(res.data);
      setTotal(res.total);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(page); }, [page]);

  return (
    <Card
      title="操作日志"
      extra={<Button icon={<ReloadOutlined />} onClick={() => load(page)}>刷新</Button>}
    >
      <Table
        rowKey="id"
        loading={loading}
        dataSource={logs as Array<Record<string, unknown>>}
        columns={[
          { title: '时间', dataIndex: 'createdAt', render: (v) => v ? new Date(String(v)).toLocaleString() : '—' },
          { title: '操作', dataIndex: 'action' },
          { title: '实体', dataIndex: 'entityType' },
          {
            title: '操作人',
            render: (_, r) => {
              const u = r.user as { displayName?: string; username?: string } | undefined;
              return u?.displayName ?? u?.username ?? '—';
            },
          },
        ]}
        pagination={{
          current: page,
          total,
          pageSize: 20,
          onChange: setPage,
        }}
      />
    </Card>
  );
}
