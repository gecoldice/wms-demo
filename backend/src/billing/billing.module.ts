import { Module } from '@nestjs/common';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { BillingEngineService } from './billing-engine.service';
import { BillingStorageService } from './billing-storage.service';

@Module({
  controllers: [BillingController],
  providers: [BillingService, BillingEngineService, BillingStorageService],
  exports: [BillingService, BillingEngineService, BillingStorageService],
})
export class BillingModule {}
