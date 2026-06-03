/**
 * 仓库模块演示数据种子
 * 用法: node scripts/seed-warehouse-demo.mjs
 * 前提: 后端 http://127.0.0.1:3000 已启动
 */
const BASE = 'http://127.0.0.1:3000/api';

async function api(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${method} ${path} => ${res.status}: ${text}`);
  }
  return res.json();
}

async function main() {
  console.log('==> 读取组织树...');
  let tree = (await api('GET', '/org/tree')).data;

  if (!tree?.length) {
    console.log('未找到大区，创建演示数据...');
    const region = (await api('POST', '/regions', { code: 'SH', name: '上海大区' })).data;
    const wh = (await api('POST', '/warehouses', { regionId: region.id, code: 'SHLG', name: '临港仓库' })).data;
    await api('POST', '/compartments', { warehouseId: wh.id, code: '1A', name: '1A' });
    await api('POST', '/compartments', { warehouseId: wh.id, code: '1B', name: '1B' });
    tree = (await api('GET', '/org/tree')).data;
  }

  const region = tree[0];
  const wh = region.warehouses[0];
  let c1a = wh.compartments.find((c) => c.code === '1A');
  let c1b = wh.compartments.find((c) => c.code === '1B');

  if (!c1a) c1a = (await api('POST', '/compartments', { warehouseId: wh.id, code: '1A', name: '1A' })).data;
  if (!c1b) c1b = (await api('POST', '/compartments', { warehouseId: wh.id, code: '1B', name: '1B' })).data;

  console.log(`大区: ${region.name}  仓库: ${wh.name}`);

  console.log('==> 维护仓间类型与面积...');
  await api('PUT', `/compartments/${c1a.id}`, { name: '1A', storageType: '甲类', areaSqm: 1200 });
  await api('PUT', `/compartments/${c1b.id}`, { name: '1B', storageType: '乙类', areaSqm: 800 });

  console.log('==> 创建库区（仅库区类型）...');
  const zones1a = (await api('GET', `/zones?compartmentId=${c1a.id}`)).data;
  let storage1a = zones1a.find((z) => z.zoneType === '存储区');
  if (!storage1a) {
    storage1a = (await api('POST', '/zones', { compartmentId: c1a.id, zoneType: '存储区' })).data;
  }
  for (const zt of ['收货区', '发货区']) {
    if (!zones1a.some((z) => z.zoneType === zt)) {
      await api('POST', '/zones', { compartmentId: c1a.id, zoneType: zt });
    }
  }
  const zones1b = (await api('GET', `/zones?compartmentId=${c1b.id}`)).data;
  let storage1b = zones1b.find((z) => z.zoneType === '存储区');
  if (!storage1b) {
    storage1b = (await api('POST', '/zones', { compartmentId: c1b.id, zoneType: '存储区' })).data;
  }

  console.log('==> 批量导入库位...');
  const r1 = await api('POST', '/locations/bulk', {
    zoneId: storage1a.id,
    compartmentId: c1a.id,
    codes: [
      'SH-LG-1A-01-01-01', 'SH-LG-1A-01-01-02', 'SH-LG-1A-01-01-03',
      'SH-LG-1A-01-02-01', 'SH-LG-1A-01-02-02',
    ],
  });
  console.log(`  1A 存储区: 新增 ${r1.data.created} 个库位`);

  const r2 = await api('POST', '/locations/bulk', {
    zoneId: storage1b.id,
    compartmentId: c1b.id,
    codes: ['SH-LG-1B-01-01-01', 'SH-LG-1B-01-01-02', 'SH-LG-1B-01-01-03'],
  });
  console.log(`  1B 存储区: 新增 ${r2.data.created} 个库位`);

  console.log('==> 接口自检...');
  for (const path of ['/org/tree', '/locations/occupied-ids', '/appointments/dock-berths']) {
    const r = await api('GET', path);
    const n = Array.isArray(r.data) ? r.data.length : 1;
    console.log(`  PASS ${path} (${n})`);
  }

  const final = (await api('GET', '/org/tree')).data;
  const w = final[0].warehouses[0];
  console.log('\n==> 当前数据结构:');
  for (const c of w.compartments) {
    const locs = c.zones.reduce((s, z) => s + z.locations.length, 0);
    const zoneTypes = c.zones.map((z) => z.zoneType).join(', ');
    console.log(`  ${c.code} [${c.storageType ?? '-'} ${c.areaSqm ?? '-'}㎡] 库区: ${zoneTypes || '无'}  库位: ${locs}`);
  }
  console.log('\n演示数据已就绪，刷新前端「仓库」页面即可查看。');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
