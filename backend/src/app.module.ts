import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { PermissionsGuard } from './auth/permissions.guard';
import { SystemModule } from './system/system.module';
import { WorkflowModule } from './workflow/workflow.module';
import { MasterModule } from './master/master.module';
import { MsdsModule } from './msds/msds.module';
import { InventoryModule } from './inventory/inventory.module';
import { InboundModule } from './inbound/inbound.module';
import { OutboundModule } from './outbound/outbound.module';
import { StocktakeModule } from './stocktake/stocktake.module';
import { AppointmentModule } from './appointment/appointment.module';
import { BillingModule } from './billing/billing.module';
import { ProcurementModule } from './procurement/procurement.module';
import { HealthController } from './common/health.controller';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    SystemModule,
    WorkflowModule,
    MasterModule,
    MsdsModule,
    InventoryModule,
    InboundModule,
    AppointmentModule,
    OutboundModule,
    StocktakeModule,
    BillingModule,
    ProcurementModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
