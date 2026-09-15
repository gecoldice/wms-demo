import { ForbiddenException, Inject, Injectable, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { AuthUserContext } from './auth.types';
import {
  allowedOwnerIds,
  assertCanManageOwners,
  assertOwnerAccess,
  OWNER_SCOPE_FORBIDDEN,
  resolveEffectiveScope,
  resolveOwnerListFilter,
  type OwnerWhere,
} from './data-scope';

type ReqWithUser = { user?: AuthUserContext };

@Injectable({ scope: Scope.REQUEST })
export class DataScopeService {
  constructor(@Inject(REQUEST) private readonly req: ReqWithUser) {}

  currentUser(): AuthUserContext {
    const user = this.req?.user;
    if (!user) throw new ForbiddenException('Not authenticated');
    return user;
  }

  actorId(): string {
    return this.currentUser().id;
  }

  resolve() {
    return resolveEffectiveScope(this.currentUser());
  }

  assertOwner(ownerId: string | null | undefined): void {
    assertOwnerAccess(this.currentUser(), ownerId);
  }

  assertOwners(ownerIds: Array<string | null | undefined>): void {
    for (const id of ownerIds) this.assertOwner(id);
  }

  assertCanManageOwners(): void {
    assertCanManageOwners(this.currentUser());
  }

  ownerWhere(requestedOwnerId?: string | null): OwnerWhere {
    return resolveOwnerListFilter(this.currentUser(), requestedOwnerId);
  }

  allowedOwnerIds(): string[] | null {
    return allowedOwnerIds(this.currentUser());
  }

  ownerIdInFilter(): { in: string[] } | undefined {
    const ids = this.allowedOwnerIds();
    if (ids === null) return undefined;
    if (!ids.length) throw new ForbiddenException(OWNER_SCOPE_FORBIDDEN);
    return { in: ids };
  }
}
