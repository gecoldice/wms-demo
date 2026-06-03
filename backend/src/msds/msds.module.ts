import { Module } from '@nestjs/common';
import { MsdsController } from './msds.controller';
import { MsdsLlmService } from './msds-llm.service';
import { MsdsParserService } from './msds-parser.service';
import { MsdsService } from './msds.service';

@Module({
  controllers: [MsdsController],
  providers: [MsdsService, MsdsParserService, MsdsLlmService],
  exports: [MsdsService],
})
export class MsdsModule {}
