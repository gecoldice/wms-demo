import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { AppointmentService } from './appointment.service';
import {
  CreateAppointmentDto,
  GateExitDto,
  GateVerifyDto,
  GeoCheckInDto,
  MatchPoOrderDto,
  OcrPoOrderDto,
  SubmitAppointmentDto,
  VehiclePhotoBatchDto,
} from './dto/appointment.dto';

/**
 * 微信小程序预留接口（/api/mini/*）
 * 后续小程序直接对接此 Controller
 */
@Controller('mini')
export class MiniAppointmentController {
  constructor(private readonly appointmentService: AppointmentService) {}

  @Get('time-slots')
  getTimeSlots(
    @Query('warehouseId') warehouseId: string,
    @Query('date') date: string,
  ) {
    return this.appointmentService.getTimeSlots(warehouseId, date);
  }

  @Post('appointments')
  create(@Body() body: CreateAppointmentDto) {
    return this.appointmentService.create(body);
  }

  @Get('appointments/:id')
  get(@Param('id') id: string) {
    return this.appointmentService.get(id);
  }

  @Post('appointments/:id/submit')
  submit(@Param('id') id: string, @Body() body: SubmitAppointmentDto) {
    return this.appointmentService.submit(id, body);
  }

  @Post('appointments/:id/vehicle-photos')
  uploadPhotos(
    @Param('id') id: string,
    @Body() body: VehiclePhotoBatchDto,
  ) {
    return this.appointmentService.uploadVehiclePhotos(id, body);
  }

  @Post('appointments/match-po')
  matchPo(@Body() body: MatchPoOrderDto) {
    return this.appointmentService.matchInboundOrder(body);
  }

  @Post('appointments/ocr-po')
  ocrPo(@Body() body: OcrPoOrderDto) {
    return this.appointmentService.ocrPoOrder(body);
  }

  @Post('appointments/:id/geo-check-in')
  geoCheckIn(@Param('id') id: string, @Body() body: GeoCheckInDto) {
    return this.appointmentService.geoCheckIn(id, body);
  }
}

/** 道闸系统预留接口（/api/gate/*） */
@Controller('gate')
export class GateController {
  constructor(private readonly appointmentService: AppointmentService) {}

  @Post('verify')
  verify(@Body() body: GateVerifyDto) {
    return this.appointmentService.gateVerify(body);
  }

  @Post('exit')
  exit(@Body() body: GateExitDto) {
    return this.appointmentService.gateExit(body);
  }
}
