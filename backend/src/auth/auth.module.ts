import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController, OperationLogController } from './auth.controller';
import { AuthService } from './auth.service';
import { DataScopeService } from './data-scope.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PermissionsGuard } from './permissions.guard';

@Global()
@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET || 'wms-demo-dev-secret-change-in-prod',
      signOptions: { expiresIn: '8h' },
    }),
  ],
  controllers: [AuthController, OperationLogController],
  providers: [AuthService, JwtAuthGuard, PermissionsGuard, DataScopeService],
  exports: [AuthService, JwtAuthGuard, PermissionsGuard, DataScopeService],
})
export class AuthModule {}
