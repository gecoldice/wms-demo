import { Module } from '@nestjs/common';
import { MasterController } from './master.controller';
import { MasterService } from './master.service';
import { CompanyLookupService } from './company-lookup.service';
import { SkuPackService } from './sku-pack.service';

@Module({
  controllers: [MasterController],
  providers: [MasterService, CompanyLookupService, SkuPackService],
  exports: [MasterService, SkuPackService],
})
export class MasterModule {}
