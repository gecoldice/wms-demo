/**
 * docs/04 section 5 - E2E test 1: hazardous inbound -> outbound
 * Run: npx ts-node scripts/e2e-test1.ts
 */
import { execSync } from 'child_process';

const BASE = process.env.API_BASE ?? 'http://localhost:3000/api';
const PSQL =
  process.env.PSQL_PATH ??
  'C:\\Program Files\\PostgreSQL\\16\\bin\\psql.exe';

async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text}`);
  return JSON.parse(text) as T;
}

function log(step: string, detail?: string) {
  console.log(`[${step}]${detail ? ' ' + detail : ''}`);
}

async function cleanupTestInventory(ownerId: string, materialNo: string) {
  const pgUser = process.env.PGUSER ?? 'wms';
  const pgPass = process.env.PGPASSWORD ?? 'wms123';
  const pgDb = process.env.PGDATABASE ?? 'wms_demo';
  const sql =
    `DELETE FROM verify_records WHERE pick_task_id IN (` +
    `SELECT id FROM pick_tasks WHERE inventory_id IN (` +
    `SELECT id FROM inventory WHERE owner_id='${ownerId}' AND owner_material_no='${materialNo}')); ` +
    `DELETE FROM pick_tasks WHERE inventory_id IN (` +
    `SELECT id FROM inventory WHERE owner_id='${ownerId}' AND owner_material_no='${materialNo}'); ` +
    `DELETE FROM inventory_transactions WHERE inventory_id IN (` +
    `SELECT id FROM inventory WHERE owner_id='${ownerId}' AND owner_material_no='${materialNo}'); ` +
    `DELETE FROM inventory WHERE owner_id='${ownerId}' AND owner_material_no='${materialNo}';`;
  execSync(
    `"${PSQL}" -h localhost -U ${pgUser} -d ${pgDb} -v ON_ERROR_STOP=1 -c "${sql}"`,
    { env: { ...process.env, PGPASSWORD: pgPass }, stdio: 'pipe' },
  );
  log('0', `Reset inventory for ${materialNo}`);
}

async function ensureMaster() {
  let ownerRes = await api<{ data: { id: string; code: string }[] }>('/owners');
  let owner = ownerRes.data.find((o) => o.code === 'OWN_A');
  if (!owner) {
    owner = (
      await api<{ data: { id: string; code: string } }>('/owners', 'POST', {
        code: 'OWN_A',
        name: '测试货主A',
        defaultGoodsStatus: 'PENDING_QC',
      })
    ).data;
    log('1', `Created owner ${owner.code}`);
  } else log('1', `Owner exists ${owner.code}`);

  let regions = await api<{ data: { id: string; code: string }[] }>('/regions');
  let region = regions.data.find((r) => r.code === 'SH');
  if (!region) {
    region = (
      await api<{ data: { id: string; code: string } }>('/regions', 'POST', {
        code: 'SH',
        name: '上海大区',
      })
    ).data;
  }

  let warehouses = await api<{ data: { id: string; code: string }[] }>(
    `/warehouses?regionId=${region.id}`,
  );
  let warehouse = warehouses.data.find((w) => w.code === 'SJ');
  if (!warehouse) {
    warehouse = (
      await api<{ data: { id: string; code: string } }>('/warehouses', 'POST', {
        regionId: region.id,
        code: 'SJ',
        name: '松江仓库',
      })
    ).data;
  }

  let compartments = await api<{ data: { id: string; code: string }[] }>(
    `/compartments?warehouseId=${warehouse.id}`,
  );
  let compartment = compartments.data.find((c) => c.code === 'A1');
  if (!compartment) {
    compartment = (
      await api<{ data: { id: string; code: string } }>('/compartments', 'POST', {
        warehouseId: warehouse.id,
        code: 'A1',
        name: 'A1仓间',
      })
    ).data;
  }

  const zoneList = await api<
    { data: { id: string; zoneType: string; code: string }[] }
  >(`/zones?compartmentId=${compartment.id}`);

  let stgZone = zoneList.data.find((z) => z.zoneType === 'STORAGE');
  if (!stgZone) {
    stgZone = (
      await api<{ data: { id: string } }>('/zones', 'POST', {
        compartmentId: compartment.id,
        code: 'STG',
        name: '存储区',
        zoneType: 'STORAGE',
      })
    ).data as { id: string; zoneType: string; code: string };
  }

  let rcvZone = zoneList.data.find((z) => z.zoneType === 'RECEIVING');
  if (!rcvZone) {
    rcvZone = (
      await api<{ data: { id: string } }>('/zones', 'POST', {
        compartmentId: compartment.id,
        code: 'RCV',
        name: '收货区',
        zoneType: 'RECEIVING',
      })
    ).data as { id: string; zoneType: string; code: string };
  }

  let locations = await api<{ data: { id: string; code: string }[] }>(
    `/locations?compartmentId=${compartment.id}`,
  );
  let storageLoc = locations.data.find((l) => l.code === 'SHSJ-A1-01-02-03');
  if (!storageLoc) {
    storageLoc = (
      await api<{ data: { id: string; code: string } }>('/locations', 'POST', {
        zoneId: stgZone.id,
        compartmentId: compartment.id,
        aisle: '01',
        bay: '02',
        level: '03',
      })
    ).data;
    log('2', `Storage location ${storageLoc.code}`);
  }

  let rcvLoc = locations.data.find((l) => l.code === 'SHSJ-A1-RCV-01');
  if (!rcvLoc) {
    rcvLoc = (
      await api<{ data: { id: string; code: string } }>('/locations', 'POST', {
        zoneId: rcvZone.id,
        compartmentId: compartment.id,
        code: 'SHSJ-A1-RCV-01',
      })
    ).data;
    log('2', `Receive location ${rcvLoc.code}`);
  }

  let skus = await api<{ data: { id: string; materialNo: string }[] }>(
    `/skus?ownerId=${owner.id}`,
  );
  let sku = skus.data.find((s) => s.materialNo === 'M001');
  if (!sku) {
    sku = (
      await api<{ data: { id: string; materialNo: string } }>('/skus', 'POST', {
        ownerId: owner.id,
        materialNo: 'M001',
        barcode: '6901234567890',
        nameCn: '乙醇溶液',
        nameEn: 'Ethanol Solution',
        spec: '200L/桶',
        unit: 'PAILS',
        cargoTypeCode: 'G',
        packagingTypeCode: 'PAILS',
        batchManaged: true,
        expiryManaged: true,
        shelfLifeDays: 365,
        dgAttributes: {
          unNo: '1170',
          casNo: '64-17-5',
          dgClass: '3',
          pg: 'II',
          flashPoint: '13',
        },
      })
    ).data;
    log('1', `Created SKU ${sku.materialNo}`);
  }

  let customerRes = await api<{ data: { id: string; code: string }[] }>(
    `/customers?ownerId=${owner.id}`,
  );
  let customer = customerRes.data[0];
  if (!customer) {
    customer = (
      await api<{ data: { id: string } }>('/customers', 'POST', {
        ownerId: owner.id,
        code: 'CUST01',
        name: '测试客户',
      })
    ).data as { id: string; code: string };
  }

  return {
    owner,
    warehouse,
    storageLoc,
    rcvLoc,
    sku,
    customer,
  };
}

async function main() {
  console.log('=== docs/04 Test 1: Inbound -> Outbound ===\n');
  const ctx = await ensureMaster();
  await cleanupTestInventory(ctx.owner.id, 'M001');

  const asn = (
    await api<{ data: { id: string; asnNo: string } }>('/inbound-asn', 'POST', {
      ownerId: ctx.owner.id,
      asnNo: `ASN-T1-${Date.now()}`,
    })
  ).data;
  log('3', `ASN ${asn.asnNo}`);

  const inOrder = (
    await api<{ data: { id: string; orderNo: string; lines: { id: string }[] } }>(
      '/inbound-orders',
      'POST',
      {
        ownerId: ctx.owner.id,
        warehouseId: ctx.warehouse.id,
        asnId: asn.id,
        lines: [
          {
            skuId: ctx.sku.id,
            ownerMaterialNo: 'M001',
            batchNo: 'B20260526',
            expectedQty: 10,
          },
        ],
      },
    )
  ).data;
  log('3', `Inbound order ${inOrder.orderNo}`);

  await api(`/inbound-orders/${inOrder.id}/submit`, 'POST');
  await api(`/inbound-orders/${inOrder.id}/start-receive`, 'POST', {});

  const receiveKey = `recv-t1-${Date.now()}`;
  const receiveRes = await api<{
    data: {
      results: { inventoryId: string; receiveLineId: string }[];
    };
  }>(`/inbound-orders/${inOrder.id}/receive`, 'POST', {
    lines: [
      {
        lineId: inOrder.lines[0].id,
        locationId: ctx.rcvLoc.id,
        qty: 10,
        goodsStatusCode: 'PENDING_QC',
        idempotencyKey: receiveKey,
      },
    ],
  });
  log('4', 'Received 10 x PENDING_QC at RCV-01');

  const receiveLineId = receiveRes.data.results[0].receiveLineId;

  await api(`/inbound-orders/${inOrder.id}/putaway-tasks`, 'POST', {
    tasks: [
      {
        receiveLineId,
        toLocationId: ctx.storageLoc.id,
        qty: 10,
        goodsStatusCode: 'QUALIFIED',
      },
    ],
  });

  const putawayList = await api<{
    data: { id: string; status: string }[];
  }>(`/putaway-tasks?inboundOrderId=${inOrder.id}`);
  const putawayTask = putawayList.data.find((t) => t.status === 'PENDING');
  if (!putawayTask) throw new Error('No putaway task');

  await api(`/putaway-tasks/${putawayTask.id}/confirm`, 'POST', {
    goodsStatusCode: 'QUALIFIED',
    idempotencyKey: `putaway-t1-${putawayTask.id}`,
  });
  log('5', 'QC -> QUALIFIED, putaway to SHSJ-A1-01-02-03');

  const invBefore = await api<{
    data: { qty: string }[];
    total: number;
  }>(
    `/inventory/query?ownerId=${ctx.owner.id}&ownerMaterialNo=M001&locationCode=SHSJ-A1-01-02-03`,
  );
  const qtyBefore = invBefore.data.reduce((s, r) => s + Number(r.qty), 0);
  if (Math.abs(qtyBefore - 10) > 0.001) {
    throw new Error(`Expected inventory 10, got ${qtyBefore}`);
  }
  log('5', `Inventory at storage: ${qtyBefore}`);

  const outOrder = (
    await api<{
      data: {
        id: string;
        orderNo: string;
        lines: { id: string }[];
        pickTasks?: { id: string }[];
      };
    }>('/outbound-orders', 'POST', {
      ownerId: ctx.owner.id,
      warehouseId: ctx.warehouse.id,
      customerId: ctx.customer.id,
      customerOrderNo: `CO-T1-${Date.now()}`,
      lines: [
        {
          skuId: ctx.sku.id,
          ownerMaterialNo: 'M001',
          batchNo: 'B20260526',
          orderedQty: 10,
        },
      ],
    })
  ).data;
  log('6', `Outbound order ${outOrder.orderNo}`);

  await api(`/outbound-orders/${outOrder.id}/submit`, 'POST');
  await api(`/outbound-orders/${outOrder.id}/allocate`, 'POST');

  const allocated = await api<{
    data: { pickTasks: { id: string; qty: string }[] };
  }>(`/outbound-orders/${outOrder.id}`);
  const pickTasks = allocated.data.pickTasks ?? [];
  if (!pickTasks.length) throw new Error('No pick tasks after allocate');

  await api(`/outbound-orders/${outOrder.id}/pick`, 'POST', {
    tasks: pickTasks.map((t) => ({
      pickTaskId: t.id,
      pickedQty: Number(t.qty),
      idempotencyKey: `pick-t1-${t.id}`,
    })),
  });
  log('6', 'Picked 10');

  await api(`/outbound-orders/${outOrder.id}/verify`, 'POST', {
    records: pickTasks.map((t) => ({
      pickTaskId: t.id,
      verifiedQty: Number(t.qty),
      idempotencyKey: `verify-t1-${t.id}`,
    })),
  });
  log('6', 'Verified 10');

  await api(`/outbound-orders/${outOrder.id}/confirm-ship`, 'POST', {});
  log('6', 'Ship confirmed');

  const invAfter = await api<{ data: { qty: string }[]; total: number }>(
    `/inventory/query?ownerId=${ctx.owner.id}&ownerMaterialNo=M001`,
  );
  const qtyAfter = invAfter.data.reduce((s, r) => s + Number(r.qty), 0);
  if (Math.abs(qtyAfter) > 0.001) {
    throw new Error(`Expected inventory 0, got ${qtyAfter}`);
  }
  log('7', `Final inventory qty: ${qtyAfter} (OK)`);

  const txns = await api<{ data: unknown[]; total: number }>(
    `/inventory/transactions?ownerId=${ctx.owner.id}`,
  );
  log('7', `Transactions: ${txns.total} records`);

  console.log('\n=== Test 1 PASSED ===');
}

main().catch((e) => {
  console.error('\n=== Test 1 FAILED ===');
  console.error(e);
  process.exit(1);
});
