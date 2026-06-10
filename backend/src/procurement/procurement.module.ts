import { Module } from '@nestjs/common';
import { WorkflowModule } from '../workflow/workflow.module';
import { ProcurementController } from './procurement.controller';
import { ProcurementService } from './procurement.service';
import { EmailService } from './email.service';

@Module({
  imports: [WorkflowModule],
  controllers: [ProcurementController],
  providers: [ProcurementService, EmailService],
  exports: [ProcurementService],
})
export class ProcurementModule {}
