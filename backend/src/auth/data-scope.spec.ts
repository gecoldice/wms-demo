import { ForbiddenException } from '@nestjs/common';
import { AuthUserContext } from './auth.types';
import {
  allowedOwnerIds,
  assertCanManageOwners,
  assertOwnerAccess,
  OWNER_SCOPE_FORBIDDEN,
  resolveEffectiveScope,
  resolveOwnerListFilter,
} from './data-scope';

function user(scopes: AuthUserContext['dataScopes'], extra?: Partial<AuthUserContext>): AuthUserContext {
  return {
    id: extra?.id ?? 'u1',
    username: extra?.username ?? 'tester',
    displayName: 'Tester',
    warehouseId: extra?.warehouseId ?? null,
    roles: extra?.roles ?? [],
    permissions: extra?.permissions ?? [],
    dataScopes: scopes,
  };
}

const OWNER_A = '11111111-1111-1111-1111-111111111111';
const OWNER_B = '22222222-2222-2222-2222-222222222222';

function assertEqual(actual: unknown, expected: unknown, msg?: string) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(msg ?? `expected ${e} but got ${a}`);
}

function assertThrowsForbidden(fn: () => void) {
  try {
    fn();
  } catch (err) {
    if (err instanceof ForbiddenException) {
      const body = err.getResponse();
      const message = typeof body === 'string' ? body : (body as { message?: string }).message;
      if (message !== OWNER_SCOPE_FORBIDDEN) {
        throw new Error(`expected message ${OWNER_SCOPE_FORBIDDEN}, got ${message}`);
      }
      return;
    }
    throw err;
  }
  throw new Error('expected ForbiddenException');
}

function run(name: string, fn: () => void) {
  try {
    fn();
    console.log(`ok  ${name}`);
  } catch (e) {
    console.error(`not ok  ${name}`);
    console.error(e);
    process.exitCode = 1;
  }
}

run('ALL scope allows any owner', () => {
  const u = user([{ scopeType: 'ALL' }]);
  assertEqual(resolveEffectiveScope(u).kind, 'ALL');
  assertOwnerAccess(u, OWNER_A);
  assertOwnerAccess(u, OWNER_B);
  assertEqual(resolveOwnerListFilter(u, OWNER_A), { ownerId: OWNER_A });
  assertEqual(resolveOwnerListFilter(u, undefined), {});
  assertEqual(allowedOwnerIds(u), null);
});

run('* permission does not grant ALL data', () => {
  const u = user([], { permissions: ['*'] });
  const scope = resolveEffectiveScope(u);
  assertEqual(scope.kind, 'RESTRICTED');
  assertThrowsForbidden(() => assertOwnerAccess(u, OWNER_A));
  assertThrowsForbidden(() => resolveOwnerListFilter(u, OWNER_A));
});

run('OWNER restricted: cross-owner read/write 403', () => {
  const u = user([{ scopeType: 'OWNER', ownerId: OWNER_B }]);
  assertOwnerAccess(u, OWNER_B);
  assertThrowsForbidden(() => assertOwnerAccess(u, OWNER_A));
  assertThrowsForbidden(() => resolveOwnerListFilter(u, OWNER_A));
  assertEqual(resolveOwnerListFilter(u, OWNER_B), { ownerId: OWNER_B });
  assertEqual(resolveOwnerListFilter(u, undefined), { ownerId: { in: [OWNER_B] } });
  assertEqual(allowedOwnerIds(u), [OWNER_B]);
});

run('OWNER + ALL prefers ALL', () => {
  const u = user([
    { scopeType: 'ALL' },
    { scopeType: 'OWNER', ownerId: OWNER_B },
  ]);
  assertEqual(resolveEffectiveScope(u).kind, 'ALL');
  assertOwnerAccess(u, OWNER_A);
});

run('WAREHOUSE only does not restrict owners', () => {
  const u = user([{ scopeType: 'WAREHOUSE', warehouseId: 'wh-sj' }]);
  assertOwnerAccess(u, OWNER_A);
  assertEqual(resolveOwnerListFilter(u, undefined), {});
  assertEqual(allowedOwnerIds(u), null);
});

run('owner portal cannot manage owners', () => {
  const portal = user([{ scopeType: 'OWNER', ownerId: OWNER_B }]);
  assertThrowsForbidden(() => assertCanManageOwners(portal));
  assertCanManageOwners(user([{ scopeType: 'ALL' }]));
  assertCanManageOwners(user([{ scopeType: 'WAREHOUSE', warehouseId: 'wh' }]));
});

run('empty OWNER bindings deny all', () => {
  const u = user([{ scopeType: 'OWNER', ownerId: null }]);
  assertThrowsForbidden(() => assertOwnerAccess(u, OWNER_A));
  assertThrowsForbidden(() => resolveOwnerListFilter(u));
});

run('OWNER + WAREHOUSE still forbids other owners', () => {
  const u = user([
    { scopeType: 'OWNER', ownerId: OWNER_B },
    { scopeType: 'WAREHOUSE', warehouseId: 'wh-sj' },
  ]);
  assertOwnerAccess(u, OWNER_B);
  assertThrowsForbidden(() => assertOwnerAccess(u, OWNER_A));
  assertEqual(resolveOwnerListFilter(u, undefined), { ownerId: { in: [OWNER_B] } });
});

run('omit ownerId on ALL stays unfiltered', () => {
  const u = user([{ scopeType: 'ALL' }]);
  assertEqual(resolveOwnerListFilter(u, ''), {});
});

if (process.exitCode) {
  console.error('data-scope tests failed');
  process.exit(1);
} else {
  console.log('data-scope tests passed');
}
