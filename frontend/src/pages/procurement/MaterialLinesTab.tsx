import { useCallback, useEffect, useState } from 'react';
import { Button, InputNumber, Space, Table, Tag, message } from 'antd';
import RelatedDataSelect, { ENTITY_SELECT } from '../../components/RelatedDataSelect';
import { procurementApi, type OrderMaterialLine, type ProcurementMaterial } from './api';

const STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  PENDING_APPROVAL: 'processing',
  APPROVED: 'blue',
  FULFILLED: 'green',
  PARTIAL: 'orange',
  REJECTED: 'red',
  WAITING_SUPPLY: 'volcano',
};

interface Props {
  refType: 'INBOUND_ORDER' | 'OUTBOUND_ORDER';
  refId: string;
}

export default function MaterialLinesTab({ refType, refId }: Props) {
  const [lines, setLines] = useState<OrderMaterialLine[]>([]);
  const [materials, setMaterials] = useState<ProcurementMaterial[]>([]);
  const [loading, setLoading] = useState(false);
  const [addMaterialId, setAddMaterialId] = useState<string>();
  const [addQty, setAddQty] = useState<number>(1);

  const load = useCallback(async () => {
    if (!refId) return;
    setLoading(true);
    try {
      const [lRes, mRes] = await Promise.all([
        procurementApi.listOrderMaterialLines(refType, refId),
        procurementApi.listMaterials(),
      ]);
      setLines(lRes.data);
      setMaterials(mRes.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [refType, refId]);

  useEffect(() => { load(); }, [load]);

  async function handleAdd() {
    if (!addMaterialId || !addQty) {
      message.warning('请选择物料和数量');
      return;
    }
    try {
      await procurementApi.addOrderMaterialLine(refType, refId, {
        materialId: addMaterialId,
        requestedQty: addQty,
      });
      setAddMaterialId(undefined);
      setAddQty(1);
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  async function handleDelete(id: string) {
    try {
      await procurementApi.deleteOrderMaterialLine(id);
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  async function handleCheckStock() {
    const draftIds = lines.filter((l) => l.status === 'DRAFT' || l.status === 'REJECTED').map((l) => l.id);
    if (draftIds.length === 0) {
      message.warning('无草稿行可检查');
      return;
    }
    try {
      const res = await procurementApi.checkStock(draftIds);
      const shortages = res.data.filter((r) => !r.canFulfill);
      if (shortages.length > 0) {
        message.warning(`${shortages.length} 行库存不足，仍可提交审批`);
      } else {
        message.success('库存充足');
      }
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  async function handleSubmitApproval() {
    const draftIds = lines.filter((l) => l.status === 'DRAFT' || l.status === 'REJECTED').map((l) => l.id);
    if (draftIds.length === 0) {
      message.warning('无草稿行可提交');
      return;
    }
    try {
      await procurementApi.submitApproval(refType, refId, draftIds);
      message.success('已提交审批');
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  return (
    <div>
      <Space style={{ marginBottom: 12 }} wrap>
        <RelatedDataSelect
          placeholder="选择物料"
          style={{ width: 220 }}
          value={addMaterialId}
          onChange={setAddMaterialId}
          items={materials}
          config={{
            ...ENTITY_SELECT.material,
            labelFn: (m) => `${m.name} (可用:${m.qtyAvailable ?? 0})`,
          }}
        />
        <InputNumber min={0} value={addQty} onChange={(v) => setAddQty(v ?? 1)} />
        <Button type="primary" onClick={handleAdd}>添加行</Button>
        <Button onClick={handleCheckStock}>检查库存</Button>
        <Button onClick={handleSubmitApproval}>提交审批</Button>
      </Space>
      <Table
        rowKey="id"
        size="small"
        loading={loading}
        dataSource={lines}
        pagination={false}
        columns={[
          { title: '物料', render: (_: unknown, r) => r.material?.name ?? r.materialId },
          { title: '申请数量', dataIndex: 'requestedQty' },
          { title: '已满足', dataIndex: 'fulfilledQty' },
          { title: '缺口', dataIndex: 'shortageQty', render: (v: number) => v ?? '-' },
          { title: '单位', dataIndex: 'unit' },
          {
            title: '状态', dataIndex: 'status',
            render: (v: string) => <Tag color={STATUS_COLOR[v]}>{v}</Tag>,
          },
          {
            title: '操作', width: 80,
            render: (_: unknown, r) =>
              (r.status === 'DRAFT' || r.status === 'REJECTED') && (
                <Button size="small" danger onClick={() => handleDelete(r.id)}>删除</Button>
              ),
          },
        ]}
      />
    </div>
  );
}
