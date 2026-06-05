import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUserContext } from '../auth/auth.types';
import { WorkflowService } from './workflow.service';

@Controller('workflow')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class WorkflowController {
  constructor(private readonly workflowService: WorkflowService) {}

  @Get('definitions')
  @RequirePermissions('workflow.config.view')
  listDefinitions() {
    return this.workflowService.listDefinitions();
  }

  @Get('definitions/:code')
  @RequirePermissions('workflow.config.view')
  getDefinition(@Param('code') code: string) {
    return this.workflowService.getDefinition(code);
  }

  @Get('tasks')
  @RequirePermissions('workflow.task.view')
  listTasks(
    @CurrentUser() user: AuthUserContext,
    @Query('status') status?: string,
    @Query('warehouseId') warehouseId?: string,
  ) {
    return this.workflowService.listTasks(user, status ?? 'PENDING', warehouseId);
  }

  @Post('tasks/:id/approve')
  @RequirePermissions('workflow.task.approve')
  approve(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @Body() body: { comment?: string },
  ) {
    return this.workflowService.approveTask(id, user, body.comment);
  }

  @Post('tasks/:id/reject')
  @RequirePermissions('workflow.task.approve')
  reject(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @Body() body: { comment?: string; reasonCode?: string },
  ) {
    return this.workflowService.rejectTask(id, user, body.comment, body.reasonCode);
  }

  @Get('instances/by-business')
  @RequirePermissions('workflow.task.view')
  getByBusiness(
    @Query('businessType') businessType: string,
    @Query('businessId') businessId: string,
  ) {
    return this.workflowService.getInstanceByBusiness(businessType, businessId);
  }
}
