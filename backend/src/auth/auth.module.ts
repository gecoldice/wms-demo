import { Module } from '@nestjs/common';
import { AuthController, OperationLogController } from './auth.controller';

@Module({
  controllers: [AuthController, OperationLogController],
})
export class AuthModule {}
