import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUserContext } from '../auth/auth.types';
import { SystemService } from './system.service';

@Controller('system')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class SystemController {
  constructor(private readonly systemService: SystemService) {}

  @Get('permissions')
  @RequirePermissions('system.role.view')
  listPermissions() {
    return this.systemService.listPermissions();
  }

  @Get('roles')
  @RequirePermissions('system.role.view')
  listRoles() {
    return this.systemService.listRoles();
  }

  @Get('roles/:id')
  @RequirePermissions('system.role.view')
  getRole(@Param('id') id: string) {
    return this.systemService.getRole(id);
  }

  @Post('roles')
  @RequirePermissions('system.role.config')
  createRole(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthUserContext) {
    return this.systemService.createRole(body, user.id);
  }

  @Put('roles/:id')
  @RequirePermissions('system.role.config')
  updateRole(
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.systemService.updateRole(id, body, user.id);
  }

  @Delete('roles/:id')
  @RequirePermissions('system.role.config')
  deleteRole(@Param('id') id: string, @CurrentUser() user: AuthUserContext) {
    return this.systemService.deleteRole(id, user.id);
  }

  @Get('users')
  @RequirePermissions('system.user.view')
  listUsers(@Query('page') page?: string, @Query('pageSize') pageSize?: string) {
    return this.systemService.listUsers(page, pageSize);
  }

  @Get('users/:id')
  @RequirePermissions('system.user.view')
  getUser(@Param('id') id: string) {
    return this.systemService.getUser(id);
  }

  @Post('users')
  @RequirePermissions('system.user.config')
  createUser(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthUserContext) {
    return this.systemService.createUser(body, user.id);
  }

  @Put('users/:id')
  @RequirePermissions('system.user.config')
  updateUser(
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.systemService.updateUser(id, body, user.id);
  }

  @Delete('users/:id')
  @RequirePermissions('system.user.config')
  deleteUser(@Param('id') id: string, @CurrentUser() user: AuthUserContext) {
    return this.systemService.deactivateUser(id, user.id);
  }
}
