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

async function main() {
  console.log('=== WMS Master Demo Seed ===');
  let ownerRes = await api<{ data: { id: string; code: string }[] }>('/owners');
  let owner = ownerRes.data.find((o) => o.code === 'OWN_A');
  if (!owner) {
    owner = (await api<{ data: { id: string; code: string } }>('/owners', 'POST', {
      code: 'OWN_A', name: '验收货主A', defaultGoodsStatus: 'PENDING_QC',
    })).data;
    console.log('Created owner:', owner.code);
  } else console.log('Owner exists:', owner.code);

  let regions = await api<{ data: { id: string; code: string }[] }>('/regions');
  let region = regions.data.find((r) => r.code === 'SH');
  if (!region) {
    region = (await api<{ data: { id: string; code: string } }>('/regions', 'POST', { code: 'SH', name: '上海大区' })).data;
    console.log('Created region: SH');
  }
  let warehouses = await api<{ data: { id: string; code: string }[] }>(`/warehouses?regionId=${region.id}`);
  let warehouse = warehouses.data.find((w) => w.code === 'SJ');
  if (!warehouse) {
    warehouse = (await api<{ data: { id: string; code: string } }>('/warehouses', 'POST', {
      regionId: region.id, code: 'SJ', name: '松江仓库',
    })).data;
    console.log('Created warehouse: SJ');
  }
  let compartments = await api<{ data: { id: string; code: string }[] }>(`/compartments?warehouseId=${warehouse.id}`);
  let compartment = compartments.data.find((c) => c.code === 'A1');
  if (!compartment) {
    compartment = (await api<{ data: { id: string; code: string } }>('/compartments', 'POST', {
      warehouseId: warehouse.id, code: 'A1', name: 'A1仓间',
    })).data;
    console.log('Created compartment: A1');
  }
  const zoneList = await api<{ data: { id: string; compartmentId: string; zoneType: string }[] }>(`/zones?compartmentId=${compartment.id}`);
  let zone = zoneList.data.find((z) => z.zoneType === '存储区');
  if (!zone) {
    zone = (await api<{ data: { id: string; compartmentId: string } }>('/zones', 'POST', {
      compartmentId: compartment.id, code: 'STG', name: '存储区', zoneType: '存储区',
    })).data;
    console.log('Created zone: 存储区');
  }
  let locations = await api<{ data: { id: string; code: string }[] }>(`/locations?zoneId=${zone.id}`);
  let location = locations.data.find((l) => l.code === 'SHSJ-A1-01-02-03');
  if (!location) {
    location = (await api<{ data: { id: string; code: string } }>('/locations', 'POST', {
      zoneId: zone.id, compartmentId: compartment.id, aisle: '01', bay: '02', level: '03',
    })).data;
    console.log('Created location:', location.code);
  } else console.log('Location exists:', location.code);

  let skus = await api<{ data: { id: string; materialNo: string }[] }>(`/skus?ownerId=${owner.id}`);
  let sku = skus.data.find((s) => s.materialNo === 'M001');
  if (!sku) {
    sku = (await api<{ data: { id: string; materialNo: string } }>('/skus', 'POST', {
      ownerId: owner.id, materialNo: 'M001', barcode: '6901234567890',
      nameCn: '乙醇溶液', nameEn: 'Ethanol Solution', spec: '200L/桶',
      unit: 'PAILS', cargoTypeCode: 'G', packagingTypeCode: 'PAILS',
      batchManaged: true, expiryManaged: true, shelfLifeDays: 365,
      dgAttributes: { unNo: '1170', casNo: '64-17-5', dgClass: '3', pg: 'II', flashPoint: '13', fireRisk: '甲类', concentration: '95%', ghsCategory: '易燃液体' },
    })).data;
    console.log('Created SKU:', sku.materialNo);
  } else console.log('SKU exists:', sku.materialNo);

  console.log('\n=== Demo data ready ===');
  console.log(`  Owner: OWN_A | Compartment: A1 | Location: SHSJ-A1-01-02-03 | SKU: M001`);
}

main().catch((e) => { console.error(e); process.exit(1); });
