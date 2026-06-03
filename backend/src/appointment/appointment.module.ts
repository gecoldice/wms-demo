import { Module } from '@nestjs/common';
import { AppointmentController } from './appointment.controller';
import { AppointmentService } from './appointment.service';
import { BusyLevelService } from './busy-level.service';
import { GateController, MiniAppointmentController } from './mini.controller';

@Module({
  controllers: [AppointmentController, MiniAppointmentController, GateController],
  providers: [AppointmentService, BusyLevelService],
  exports: [AppointmentService, BusyLevelService],
})
export class AppointmentModule {}
