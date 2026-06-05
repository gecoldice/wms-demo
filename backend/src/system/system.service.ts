import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';
import { AuthService } from '../auth/auth.service';

@Injectable()
export class SystemService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

  async listPermissions() {
    const data = await this.prisma.permission.findMany({
      orderBy: [{ module: 'asc' }, { sortOrder: 'asc' }, { code: 'asc' }],
    });
    const grouped: Record<string, typeof data> = {};
    for (const p of data) {
      if (!grouped[p.module]) grouped[p.module] = [];
      grouped[p.module].push(p);
    }
    return { data, grouped };
  }

  async listRoles() {
    const data = await this.prisma.role.findMany({
      include: {
        _count: { select: { userRoles: true, rolePermissions: true } },
      },
      orderBy: { code: 'asc' },
    });
    return { data };
  }

  async getRole(id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: {
        rolePermissions: { include: { permission: true } },
        roleDataScopes: true,
      },
    });
    if (!role) throw new NotFoundException('Role not found');
    return {
      data: {
        ...role,
        permissionIds: role.rolePermissions.map((rp) => rp.permissionId),
        permissionCodes: role.rolePermissions.map((rp) => rp.permission.code),
        dataScopes: role.roleDataScopes,
      },
    };
  }

  async createRole(body: Record<string, unknown>, operatorId: string) {
    const code = String(body.code ?? '').trim();
    const name = String(body.name ?? '').trim();
    if (!code || !name) throw new BadRequestException('code and name required');

    const role = await this.prisma.role.create({
      data: {
        code,
        name,
        description: body.description ? String(body.description) : null,
        clientTypes: Array.isArray(body.clientTypes)
          ? (body.clientTypes as string[])
          : ['PC'],
      },
    });

    await this.syncRolePermissions(role.id, body.permissionIds as string[] | undefined);
    await this.syncRoleDataScopes(role.id, body.dataScopes as Array<Record<string, unknown>> | undefined);
    await this.logOp(operatorId, 'CREATE_ROLE', 'role', role.id, { code, name });
    return this.getRole(role.id);
  }

  async updateRole(id: string, body: Record<string, unknown>, operatorId: string) {
    const existing = await this.prisma.role.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Role not found');

    await this.prisma.role.update({
      where: { id },
      data: {
        name: body.name !== undefined ? String(body.name) : undefined,
        description: body.description !== undefined ? (body.description ? String(body.description) : null) : undefined,
        clientTypes: Array.isArray(body.clientTypes) ? (body.clientTypes as string[]) : undefined,
      },
    });

    if (body.permissionIds !== undefined) {
      await this.syncRolePermissions(id, body.permissionIds as string[]);
    }
    if (body.dataScopes !== undefined) {
      await this.syncRoleDataScopes(id, body.dataScopes as Array<Record<string, unknown>>);
    }

    await this.logOp(operatorId, 'UPDATE_ROLE', 'role', id, body);
    return this.getRole(id);
  }

  async deleteRole(id: string, operatorId: string) {
    const existing = await this.prisma.role.findUnique({
      where: { id },
      include: { _count: { select: { userRoles: true } } },
    });
    if (!existing) throw new NotFoundException('Role not found');
    if (existing._count.userRoles > 0) {
      throw new BadRequestException('Role has assigned users');
    }
    await this.prisma.role.delete({ where: { id } });
    await this.logOp(operatorId, 'DELETE_ROLE', 'role', id, { code: existing.code });
    return { data: { id } };
  }

  async listUsers(page?: string, pageSize?: string) {
    const p = Math.max(1, parseInt(page ?? '1', 10) || 1);
    const ps = Math.min(100, Math.max(1, parseInt(pageSize ?? '20', 10) || 20));
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        skip: (p - 1) * ps,
        take: ps,
        orderBy: { createdAt: 'desc' },
        include: {
          userRoles: { include: { role: { select: { id: true, code: true, name: true } } } },
        },
      }),
      this.prisma.user.count(),
    ]);
    const data = rows.map(({ passwordHash: _, ...u }) => u);
    return { data, total, page: p, pageSize: ps };
  }

  async getUser(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        userRoles: { include: { role: true } },
        ownerDataScopes: true,
      },
    });
    if (!user) throw new NotFoundException('User not found');
    const { passwordHash: _, ...rest } = user;
    return {
      data: {
        ...rest,
        roleIds: user.userRoles.map((ur) => ur.roleId),
        ownerIds: user.ownerDataScopes.map((o) => o.ownerId),
      },
    };
  }

  async createUser(body: Record<string, unknown>, operatorId: string) {
    const username = String(body.username ?? '').trim();
    const displayName = String(body.displayName ?? '').trim();
    const password = String(body.password ?? '');
    if (!username || !displayName || !password) {
      throw new BadRequestException('username, displayName, password required');
    }

    const passwordHash = await this.authService.hashPassword(password);
    const user = await this.prisma.user.create({
      data: {
        username,
        displayName,
        passwordHash,
        warehouseId: body.warehouseId ? String(body.warehouseId) : null,
        isActive: body.isActive !== false,
      },
    });

    await this.syncUserRoles(user.id, body.roleIds as string[] | undefined);
    await this.syncUserOwners(user.id, body.ownerIds as string[] | undefined);
    await this.logOp(operatorId, 'CREATE_USER', 'user', user.id, { username });
    return this.getUser(user.id);
  }

  async updateUser(id: string, body: Record<string, unknown>, operatorId: string) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('User not found');

    const data: Record<string, unknown> = {};
    if (body.displayName !== undefined) data.displayName = String(body.displayName);
    if (body.warehouseId !== undefined) data.warehouseId = body.warehouseId ? String(body.warehouseId) : null;
    if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);
    if (body.password) {
      data.passwordHash = await this.authService.hashPassword(String(body.password));
    }

    if (Object.keys(data).length) {
      await this.prisma.user.update({ where: { id }, data });
    }
    if (body.roleIds !== undefined) await this.syncUserRoles(id, body.roleIds as string[]);
    if (body.ownerIds !== undefined) await this.syncUserOwners(id, body.ownerIds as string[]);

    await this.logOp(operatorId, 'UPDATE_USER', 'user', id, body);
    return this.getUser(id);
  }

  async deactivateUser(id: string, operatorId: string) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('User not found');
    await this.prisma.user.update({ where: { id }, data: { isActive: false } });
    await this.logOp(operatorId, 'DEACTIVATE_USER', 'user', id, {});
    return { data: { id } };
  }

  private async syncRolePermissions(roleId: string, permissionIds?: string[]) {
    await this.prisma.rolePermission.deleteMany({ where: { roleId } });
    if (!permissionIds?.length) return;
    await this.prisma.rolePermission.createMany({
      data: permissionIds.map((permissionId) => ({ roleId, permissionId })),
      skipDuplicates: true,
    });
  }

  private async syncRoleDataScopes(roleId: string, scopes?: Array<Record<string, unknown>>) {
    await this.prisma.roleDataScope.deleteMany({ where: { roleId } });
    if (!scopes?.length) return;
    await this.prisma.roleDataScope.createMany({
      data: scopes.map((s) => ({
        roleId,
        scopeType: String(s.scopeType ?? 'WAREHOUSE'),
        warehouseId: s.warehouseId ? String(s.warehouseId) : null,
        ownerId: s.ownerId ? String(s.ownerId) : null,
      })),
    });
  }

  private async syncUserRoles(userId: string, roleIds?: string[]) {
    await this.prisma.userRole.deleteMany({ where: { userId } });
    if (!roleIds?.length) return;
    await this.prisma.userRole.createMany({
      data: roleIds.map((roleId) => ({ userId, roleId })),
      skipDuplicates: true,
    });
  }

  private async syncUserOwners(userId: string, ownerIds?: string[]) {
    await this.prisma.ownerDataScope.deleteMany({ where: { userId } });
    if (!ownerIds?.length) return;
    await this.prisma.ownerDataScope.createMany({
      data: ownerIds.map((ownerId) => ({ userId, ownerId })),
      skipDuplicates: true,
    });
  }

  private logOp(
    userId: string,
    action: string,
    entityType: string,
    entityId: string,
    payload: unknown,
  ) {
    return this.prisma.operationLog.create({
      data: { userId, action, entityType, entityId, payload: payload as object },
    });
  }
}
