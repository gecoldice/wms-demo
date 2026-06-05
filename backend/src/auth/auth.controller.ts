import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Public } from './public.decorator';
import { AuthUserContext } from './auth.types';
import { PrismaService } from '../prisma/prisma.module';
import { RequirePermissions } from './require-permissions.decorator';
import { PermissionsGuard } from './permissions.guard';

class LoginDto {
  username!: string;
  password!: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  login(@Body() body: LoginDto) {
    return this.authService.login(body.username, body.password);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentUser() user: AuthUserContext) {
    return { data: user };
  }

  @UseGuards(JwtAuthGuard)
  @Get('menus')
  async menus(@CurrentUser() user: AuthUserContext) {
    const data = await this.authService.getMenusForUser(user);
    return { data };
  }
}

@Controller('operation-logs')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class OperationLogController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('system.audit.view')
  async list(
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '20',
  ) {
    const p = Math.max(1, parseInt(page, 10) || 1);
    const ps = Math.min(100, Math.max(1, parseInt(pageSize, 10) || 20));
    const [data, total] = await Promise.all([
      this.prisma.operationLog.findMany({
        skip: (p - 1) * ps,
        take: ps,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { username: true, displayName: true } } },
      }),
      this.prisma.operationLog.count(),
    ]);
    return { data, total, page: p, pageSize: ps };
  }
}
