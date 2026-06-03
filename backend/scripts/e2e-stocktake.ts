/**
 * Stocktake smoke test: SIMPLE / DYNAMIC / FULL
 * Run: npm run test:e2e-stocktake (after e2e-test1 master data exists)
 */
const BASE = process.env.API_BASE ?? 'http://localhost:3000/api';

async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text}`);
  return JSON.parse(text) as T;
}

async function ensureInventory(ownerId: string, warehouseId: string) {
  const inv = await api<{ data: { qty: string }[]; total: number }>(
    `/inventory/query?ownerId=${ownerId}&ownerMaterialNo=M001&pageSize=10`,
  );
  const total = inv.data.reduce((s, r) => s + Number(r.qty), 0);
  if (total >= 10) return;

  const skus = await api<{ data: { id: string }[] }>(`/skus?ownerId=${ownerId}`);
  const sku = skus.data.find((s) => (s as { materialNo?: string }).materialNo === 'M001') ?? skus.data[0];
  const locations = await api<{ data: { id: string; code: string }[] }>('/locations');
  const rcv = locations.data.find((l) => l.code.includes('RCV'));
  const stg = locations.data.find((l) => l.code === 'SHSJ-A1-01-02-03');
  if (!rcv || !stg) throw new Error('RCV/STG locations missing — run e2e-test1 first');

  const asn = (
    await api<{ data: { id: string } }>('/inbound-asn', 'POST', {
      ownerId,
      asnNo: `ASN-ST-${Date.now()}`,
    })
  ).data;
  const order = (
    await api<{ data: { id: string; lines: { id: string }[] } }>('/inbound-orders', 'POST', {
      ownerId,
      warehouseId,
      asnId: asn.id,
      lines: [{ skuId: sku.id, ownerMaterialNo: 'M001', batchNo: 'B-ST', expectedQty: 10 }],
    })
  ).data;
  await api(`/inbound-orders/${order.id}/submit`, 'POST');
  await api(`/inbound-orders/${order.id}/start-receive`, 'POST', {});
  const recv = await api<{ data: { results: { receiveLineId: string }[] } }>(
    `/inbound-orders/${order.id}/receive`,
    'POST',
    {
      lines: [{
        lineId: order.lines[0].id,
        locationId: rcv.id,
        qty: 10,
        goodsStatusCode: 'PENDING_QC',
        idempotencyKey: `st-recv-${Date.now()}`,
      }],
    },
  );
  await api(`/inbound-orders/${order.id}/putaway-tasks`, 'POST', {
    tasks: [{
      receiveLineId: recv.data.results[0].receiveLineId,
      toLocationId: stg.id,
      qty: 10,
      goodsStatusCode: 'QUALIFIED',
    }],
  });
  const tasks = await api<{ data: { id: string }[] }>(`/putaway-tasks?inboundOrderId=${order.id}`);
  await api(`/putaway-tasks/${tasks.data[0].id}/confirm`, 'POST', {
    goodsStatusCode: 'QUALIFIED',
    idempotencyKey: `st-putaway-${tasks.data[0].id}`,
  });
  console.log('[setup] Seeded 10 x M001 for stocktake tests');
}

async function main() {
  const owners = await api<{ data: { id: string; code: string }[] }>('/owners');
  const owner = owners.data.find((o) => o.code === 'OWN_A');
  if (!owner) throw new Error('Run e2e-test1 or seed-demo first');

  const warehouses = await api<{ data: { id: string }[] }>('/warehouses');
  const warehouse = warehouses.data[0];
  if (!warehouse) throw new Error('No warehouse');

  await ensureInventory(owner.id, warehouse.id);

  const skus = await api<{ data: { id: string }[] }>(`/skus?ownerId=${owner.id}`);
  const sku = skus.data[0];

  // 1. Simple stocktake
  const simple = await api<{ data: { id: string; lines: { id: string; systemQty: string }[] } }>(
    '/stocktakes', 'POST', {
      ownerId: owner.id,
      warehouseId: warehouse.id,
      type: 'SIMPLE',
      scope: { ownerMaterialNos: ['M001'] },
    },
  );
  console.log('[SIMPLE] created', simple.data.id, 'lines:', simple.data.lines.length);
  const sLine = simple.data.lines[0];
  await api(`/stocktakes/${simple.data.id}/count`, 'POST', {
    lines: [{ lineId: sLine.id, countedQty: Number(sLine.systemQty) }],
  });
  await api(`/stocktakes/${simple.data.id}/complete`, 'POST', {});
  console.log('[SIMPLE] completed (no diff)');

  // 2. Dynamic stocktake (recent transactions)
  const dynamic = await api<{ data: { id: string; lines: { id: string; systemQty: string }[] } }>(
    '/stocktakes', 'POST', {
      ownerId: owner.id,
      warehouseId: warehouse.id,
      type: 'DYNAMIC',
      dynamicDays: 7,
    },
  );
  console.log('[DYNAMIC] created', dynamic.data.id, 'lines:', dynamic.data.lines.length);
  if (dynamic.data.lines.length) {
    await api(`/stocktakes/${dynamic.data.id}/count`, 'POST', {
      lines: dynamic.data.lines.map((l) => ({
        lineId: l.id,
        countedQty: Number(l.systemQty),
      })),
    });
    await api(`/stocktakes/${dynamic.data.id}/complete`, 'POST', {});
    console.log('[DYNAMIC] completed');
  }

  // 3. Full stocktake — create pending outbound to verify freeze
  const pendingOut = await api<{ data: { id: string } }>('/outbound-orders', 'POST', {
    ownerId: owner.id,
    warehouseId: warehouse.id,
    lines: [{ skuId: sku.id, ownerMaterialNo: 'M001', batchNo: 'B-ST', orderedQty: 1 }],
  });
  await api(`/outbound-orders/${pendingOut.data.id}/submit`, 'POST');

  const full = await api<{ data: { id: string } }>('/stocktakes', 'POST', {
    ownerId: owner.id,
    warehouseId: warehouse.id,
    type: 'FULL',
  });
  await api(`/stocktakes/${full.data.id}/freeze`, 'POST');
  console.log('[FULL] frozen');

  try {
    await api(`/outbound-orders/${pendingOut.data.id}/allocate`, 'POST');
    throw new Error('Expected allocation to be blocked during full freeze');
  } catch (e) {
    const msg = String(e);
    if (!msg.includes('冻结')) throw e;
    console.log('[FULL] allocation blocked as expected');
  }

  const fullDetail = await api<{
    data: { id: string; lines: { id: string; systemQty: string }[] };
  }>(`/stocktakes/${full.data.id}`);
  await api(`/stocktakes/${full.data.id}/count`, 'POST', {
    lines: fullDetail.data.lines.map((l) => ({
      lineId: l.id,
      countedQty: Number(l.systemQty),
    })),
  });
  await api(`/stocktakes/${full.data.id}/complete`, 'POST', {});
  console.log('[FULL] completed, allocation unfrozen');

  console.log('\n=== Stocktake tests PASSED ===');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
