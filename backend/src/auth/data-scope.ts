import { ForbiddenException } from '@nestjs/common';
import { AuthUserContext, DataScopeEntry } from './auth.types';

export const OWNER_SCOPE_FORBIDDEN = '超出货主数据范围';

export type EffectiveScope =
  | { kind: 'ALL' }
  | {
      kind: 'RESTRICTED';
      /** null = 不限制货主（仓内作业角色） */
      ownerIds: string[] | null;
      /** null = 不限制仓库 */
      warehouseIds: string[] | null;
    };

export type OwnerWhere = {
  ownerId?: string | { in: string[] };
};

function uniq(ids: Array<string | null | undefined>): string[] {
  return [...new Set(ids.filter((id): id is string => !!id))];
}

/**
 * 合成有效数据范围。
 * `*` 功能超级权限不得在此视为 ALL —— 调用方禁止 skipOwnerFilter。
 */
export function resolveEffectiveScope(
  user: Pick<AuthUserContext, 'dataScopes'>,
): EffectiveScope {
  const scopes: DataScopeEntry[] = user.dataScopes ?? [];
  if (scopes.some((s) => s.scopeType === 'ALL')) {
    return { kind: 'ALL' };
  }

  const hasOwner = scopes.some((s) => s.scopeType === 'OWNER');
  const hasWarehouse = scopes.some((s) => s.scopeType === 'WAREHOUSE');
  const ownerIds = uniq(scopes.filter((s) => s.scopeType === 'OWNER').map((s) => s.ownerId));
  const warehouseIds = uniq(
    scopes.filter((s) => s.scopeType === 'WAREHOUSE').map((s) => s.warehouseId),
  );

  if (!hasOwner && !hasWarehouse) {
    return { kind: 'RESTRICTED', ownerIds: [], warehouseIds: [] };
  }

  return {
    kind: 'RESTRICTED',
    ownerIds: hasOwner ? ownerIds : null,
    warehouseIds: hasWarehouse ? (warehouseIds.length ? warehouseIds : null) : null,
  };
}

export function assertOwnerAccess(
  user: Pick<AuthUserContext, 'dataScopes'>,
  ownerId: string | null | undefined,
): void {
  if (!ownerId) {
    throw new ForbiddenException(OWNER_SCOPE_FORBIDDEN);
  }
  const scope = resolveEffectiveScope(user);
  if (scope.kind === 'ALL') return;
  if (scope.ownerIds === null) return;
  if (scope.ownerIds.includes(ownerId)) return;
  throw new ForbiddenException(OWNER_SCOPE_FORBIDDEN);
}

/** 货主门户不可创建/删除货主主数据 */
export function assertCanManageOwners(user: Pick<AuthUserContext, 'dataScopes'>): void {
  const scope = resolveEffectiveScope(user);
  if (scope.kind === 'ALL') return;
  if (scope.ownerIds === null) return;
  throw new ForbiddenException(OWNER_SCOPE_FORBIDDEN);
}

/**
 * 列表过滤：
 * - 显式他货主 → 403
 * - 省略 ownerId 且 RESTRICTED → { in: allowed }
 * - ALL / 仓内无货主限制 → 按请求原样（可省略=全量）
 */
export function resolveOwnerListFilter(
  user: Pick<AuthUserContext, 'dataScopes'>,
  requestedOwnerId?: string | null,
): OwnerWhere {
  const scope = resolveEffectiveScope(user);
  const requested = requestedOwnerId?.trim() || undefined;

  if (scope.kind === 'ALL') {
    return requested ? { ownerId: requested } : {};
  }

  if (scope.ownerIds === null) {
    return requested ? { ownerId: requested } : {};
  }

  if (scope.ownerIds.length === 0) {
    throw new ForbiddenException(OWNER_SCOPE_FORBIDDEN);
  }

  if (requested) {
    if (!scope.ownerIds.includes(requested)) {
      throw new ForbiddenException(OWNER_SCOPE_FORBIDDEN);
    }
    return { ownerId: requested };
  }

  return { ownerId: { in: scope.ownerIds } };
}

/** null = 全部货主；[] = 无授权 */
export function allowedOwnerIds(
  user: Pick<AuthUserContext, 'dataScopes'>,
): string[] | null {
  const scope = resolveEffectiveScope(user);
  if (scope.kind === 'ALL') return null;
  if (scope.ownerIds === null) return null;
  return scope.ownerIds;
}

export function isPickVerifySodEnabled(): boolean {
  return process.env.WMS_SOD_PICK_VERIFY !== 'false';
}
