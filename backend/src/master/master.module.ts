import { Module } from '@nestjs/common';
import { MasterController } from './master.controller';
import { MasterService } from './master.service';
import { CompanyLookupService } from './company-lookup.service';

@Module({
  controllers: [MasterController],
  providers: [MasterService, CompanyLookupService],
  exports: [MasterService],
})
export class MasterModule {}
