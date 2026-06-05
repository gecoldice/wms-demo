import { Module } from '@nestjs/common';
import { ProcurementController } from './procurement.controller';
import { ProcurementService } from './procurement.service';
import { EmailService } from './email.service';

@Module({
  controllers: [ProcurementController],
  providers: [ProcurementService, EmailService],
  exports: [ProcurementService],
})
export class ProcurementModule {}
