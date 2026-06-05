import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.module';
import { AuthUserContext, DataScopeEntry } from './auth.types';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async login(username: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { username },
      include: {
        userRoles: { include: { role: true } },
      },
    });
    if (!user?.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const context = await this.loadUserContext(user.id);
    if (!context) throw new UnauthorizedException('User inactive');

    const token = this.jwtService.sign({
      sub: user.id,
      username: user.username,
    });

    await this.prisma.operationLog.create({
      data: {
        userId: user.id,
        action: 'LOGIN',
        entityType: 'user',
        entityId: user.id,
      },
    });

    return { token, user: context };
  }

  async loadUserContext(userId: string): Promise<AuthUserContext | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: { include: { permission: true } },
                roleDataScopes: true,
              },
            },
          },
        },
        ownerDataScopes: true,
      },
    });
    if (!user?.isActive) return null;

    const roles = user.userRoles.map((ur) => ur.role.code);
    const permissionSet = new Set<string>();
    const dataScopes: DataScopeEntry[] = [];

    for (const ur of user.userRoles) {
      for (const rp of ur.role.rolePermissions) {
        permissionSet.add(rp.permission.code);
      }
      for (const ds of ur.role.roleDataScopes) {
        dataScopes.push({
          scopeType: ds.scopeType as DataScopeEntry['scopeType'],
          warehouseId: ds.warehouseId,
          ownerId: ds.ownerId,
        });
      }
    }

    for (const ods of user.ownerDataScopes) {
      dataScopes.push({ scopeType: 'OWNER', ownerId: ods.ownerId });
    }
    if (user.warehouseId) {
      dataScopes.push({ scopeType: 'WAREHOUSE', warehouseId: user.warehouseId });
    }

    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      warehouseId: user.warehouseId,
      roles,
      permissions: Array.from(permissionSet),
      dataScopes,
    };
  }

  async getMenusForUser(user: AuthUserContext) {
    const roleRecords = await this.prisma.role.findMany({
      where: { code: { in: user.roles } },
      select: { id: true },
    });
    const roleIds = roleRecords.map((r) => r.id);
    if (!roleIds.length) return [];

    const roleMenus = await this.prisma.roleMenu.findMany({
      where: { roleId: { in: roleIds } },
      include: { menu: true },
    });

    const menuMap = new Map<string, typeof roleMenus[0]['menu']>();
    for (const rm of roleMenus) {
      menuMap.set(rm.menu.id, rm.menu);
    }

    if (user.permissions.includes('*')) {
      return this.prisma.menu.findMany({
        where: { clientType: 'PC' },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      });
    }

    return Array.from(menuMap.values()).sort(
      (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
    );
  }

  hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 10);
  }
}
