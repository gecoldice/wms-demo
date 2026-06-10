import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { MasterModule } from '../master/master.module';
import { WorkflowModule } from '../workflow/workflow.module';
import { InboundController } from './inbound.controller';
import { InboundService } from './inbound.service';

@Module({
  imports: [InventoryModule, MasterModule, WorkflowModule],
  controllers: [InboundController],
  providers: [InboundService],
  exports: [InboundService],
})
export class InboundModule {}
