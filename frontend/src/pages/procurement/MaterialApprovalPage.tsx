import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Space, Table, Tag, message } from 'antd';
import { CheckOutlined, CloseOutlined, ReloadOutlined } from '@ant-design/icons';
import { procurementApi, type MaterialApproval } from './api';

export default function MaterialApprovalPage() {
  const [approvals, setApprovals] = useState<MaterialApproval[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await procurementApi.listPendingApprovals();
      setApprovals(res.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function approveLine(lineId: string) {
    try {
      await procurementApi.approveLine(lineId);
      message.success('已通过');
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  async function rejectLine(lineId: string) {
    try {
      await procurementApi.rejectLine(lineId);
      message.success('已驳回');
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  async function fulfillApproval(approval: MaterialApproval) {
    const lineIds = (approval.lines ?? []).filter((l) => l.status === 'APPROVED').map((l) => l.id);
    if (lineIds.length === 0) {
      message.warning('请先审批通过材料行');
      return;
    }
    try {
      await procurementApi.fulfillLines(lineIds);
      message.success('扣账完成');
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  return (
    <Card title="材料领用审批" extra={<Button icon={<ReloadOutlined />} onClick={load} />}>
      <Table
        rowKey="id"
        loading={loading}
        dataSource={approvals}
        expandable={{
          expandedRowRender: (approval) => (
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={approval.lines ?? []}
              columns={[
                { title: '物料', render: (_: unknown, l) => l.material?.name ?? l.materialId },
                { title: '申请数量', dataIndex: 'requestedQty' },
                { title: '单位', dataIndex: 'unit' },
                { title: '状态', dataIndex: 'status', render: (v: string) => <Tag>{v}</Tag> },
                {
                  title: '操作', width: 160,
                  render: (_: unknown, l) =>
                    l.status === 'PENDING_APPROVAL' && (
                      <Space>
                        <Button size="small" type="primary" icon={<CheckOutlined />} onClick={() => approveLine(l.id)} />
                        <Button size="small" danger icon={<CloseOutlined />} onClick={() => rejectLine(l.id)} />
                      </Space>
                    ),
                },
              ]}
            />
          ),
        }}
        columns={[
          { title: '批次号', dataIndex: 'batchNo', width: 160 },
          { title: '来源类型', dataIndex: 'refType', width: 120 },
          { title: '来源单 ID', dataIndex: 'refId', ellipsis: true },
          { title: '状态', dataIndex: 'status', render: (v: string) => <Tag color="orange">{v}</Tag> },
          { title: '申请时间', dataIndex: 'appliedAt', width: 180 },
          {
            title: '操作', width: 120,
            render: (_: unknown, r: MaterialApproval) => (
              <Button size="small" onClick={() => fulfillApproval(r)}>执行扣账</Button>
            ),
          },
        ]}
      />
    </Card>
  );
}
