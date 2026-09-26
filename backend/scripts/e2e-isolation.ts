/**
 * Owner isolation regression (CONC-20260914).
 * Run: npx ts-node --transpile-only scripts/e2e-isolation.ts
 * Requires API + DB, and preferably `npx prisma db seed`.
 */
import { api, apiExpectStatus, login, setToken } from './http';

type Owner = { id: string; code: string; name: string };
type UserCtx = { token: string; id?: string };

async function loginAs(username: string, password: string): Promise<UserCtx> {
  setToken(null);
  const res = await api<{ token: string; user: { id: string } }>('/auth/login', 'POST', {
    username,
    password,
  });
  setToken(res.token);
  return { token: res.token, id: res.user.id };
}

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

async function main() {
  console.log('=== Owner isolation ===');
  await login();

  const owners = (await api<{ data: Owner[] }>('/owners')).data;
  const ownerA =
    owners.find((o) => o.code === 'DEMO01') ??
    owners.find((o) => o.code === 'OWN_A') ??
    owners[0];
  const ownerB =
    owners.find((o) => o.code === 'C0001') ??
    owners.find((o) => o.id !== ownerA?.id);
  if (!ownerA || !ownerB) {
    throw new Error('Need two owners (seed DEMO01 + C0001). Run prisma db seed.');
  }

  const aOrders = (
    await api<{ data: Array<{ id: string; ownerId: string }> }>(`/outbound-orders?ownerId=${ownerA.id}`)
  ).data;
  const aSkus = (await api<{ data: Array<{ id: string; ownerId: string }> }>(`/skus?ownerId=${ownerA.id}`)).data;

  setToken(null);
  await apiExpectStatus(`/inventory/query?ownerId=${ownerA.id}`, 'GET', 401);

  const weijia = await loginAs('owner_weijia', 'owner123');
  assert(weijia.token, 'owner_weijia login failed — run prisma db seed');

  await apiExpectStatus(`/inventory/query?ownerId=${ownerA.id}`, 'GET', 403);
  await apiExpectStatus(`/outbound-orders?ownerId=${ownerA.id}`, 'GET', 403);
  await apiExpectStatus(`/inbound-orders?ownerId=${ownerA.id}`, 'GET', 403);
  await apiExpectStatus(`/skus?ownerId=${ownerA.id}`, 'GET', 403);
  await apiExpectStatus(`/owners/${ownerA.id}`, 'GET', 403);

  const ownOwners = (await api<{ data: Owner[] }>('/owners')).data;
  assert(
    ownOwners.every((o) => o.id === ownerB.id) && ownOwners.length >= 1,
    `owner_weijia GET /owners leaked: ${ownOwners.map((o) => o.code).join(',')}`,
  );

  const okInv = await api<{ data: Array<{ ownerId: string }> }>(
    `/inventory/query?ownerId=${ownerB.id}&pageSize=5`,
  );
  assert(
    okInv.data.every((r) => r.ownerId === ownerB.id),
    'own inventory query returned other owner',
  );

  const warehouseId = (await api<{ data: { id: string }[] }>('/warehouses')).data[0]?.id;
  await apiExpectStatus('/outbound-orders', 'POST', 403, {
    ownerId: ownerA.id,
    warehouseId,
    customerOrderNo: `ISO-LEAK-REG-${Date.now()}`,
    lines: [{ skuId: '00000000-0000-0000-0000-000000000001', ownerMaterialNo: 'X', orderedQty: 1 }],
  });

  await apiExpectStatus('/inventory/title-transfer', 'POST', 403, {
    inventoryId: '00000000-0000-0000-0000-000000000001',
    fromOwnerId: ownerA.id,
    toOwnerId: ownerB.id,
    qty: 1,
  });

  const otherOrders = (await api<{ data: Array<{ id: string; ownerId: string }> }>('/outbound-orders'))
    .data;
  assert(
    otherOrders.every((o) => o.ownerId === ownerB.id),
    'list outbound without ownerId leaked other owners',
  );

  if (aOrders[0]) {
    await apiExpectStatus(`/outbound-orders/${aOrders[0].id}`, 'GET', 403);
  }
  if (aSkus[0]) {
    await apiExpectStatus(`/skus/${aSkus[0].id}`, 'GET', 403);
  }

  const hdjx = await loginAs('owner_hdjx', 'owner123');
  assert(hdjx.token, 'owner_hdjx login failed');
  await apiExpectStatus(`/inventory/query?ownerId=${ownerB.id}`, 'GET', 403);
  await apiExpectStatus(`/skus?ownerId=${ownerB.id}`, 'GET', 403);
  await apiExpectStatus(`/owners/${ownerB.id}`, 'GET', 403);

  const starUser = await loginAs('admin', 'admin123');
  assert(starUser.token, 'admin login');
  await api(`/inventory/query?ownerId=${ownerA.id}&pageSize=1`);
  await api(`/inventory/query?ownerId=${ownerB.id}&pageSize=1`);

  const picker = await loginAs('picker_sj', 'picker123');
  assert(picker.token, 'picker_sj login failed');
  await api(`/inventory/query?ownerId=${ownerA.id}&pageSize=1`);
  await api(`/inventory/query?ownerId=${ownerB.id}&pageSize=1`);

  console.log('isolation tests passed');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
