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
  ApproveGateEntryDto,
  ConfirmUnloadDto,
  CreateAppointmentDto,
  CreateDockBerthDto,
  ReviewVehicleInspectionDto,
  SubmitAppointmentDto,
  VehiclePhotoBatchDto,
} from './dto/appointment.dto';

/** PC 端预约管理 */
@Controller('appointments')
export class AppointmentController {
  constructor(private readonly appointmentService: AppointmentService) {}

  @Get()
  list(
    @Query('warehouseId') warehouseId?: string,
    @Query('ownerId') ownerId?: string,
    @Query('status') status?: string,
    @Query('plateNumber') plateNumber?: string,
    @Query('slotDate') slotDate?: string,
  ) {
    return this.appointmentService.list({
      warehouseId,
      ownerId,
      status,
      plateNumber,
      slotDate,
    });
  }

  @Get('geo-alerts')
  listGeoAlerts(@Query('warehouseId') warehouseId?: string) {
    return this.appointmentService.listGeoAlerts(warehouseId);
  }

  @Get('time-slots')
  getTimeSlots(
    @Query('warehouseId') warehouseId: string,
    @Query('date') date: string,
  ) {
    return this.appointmentService.getTimeSlots(warehouseId, date);
  }

  @Get('dock-berths')
  listDockBerths(@Query('warehouseId') warehouseId?: string) {
    return this.appointmentService.listDockBerths(warehouseId);
  }

  @Post('dock-berths')
  createDockBerth(@Body() body: CreateDockBerthDto) {
    return this.appointmentService.createDockBerth(body);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.appointmentService.get(id);
  }

  @Post()
  create(@Body() body: CreateAppointmentDto) {
    return this.appointmentService.create(body);
  }

  @Post(':id/submit')
  submit(@Param('id') id: string, @Body() body: SubmitAppointmentDto) {
    return this.appointmentService.submit(id, body);
  }

  @Post(':id/vehicle-photos')
  uploadVehiclePhotos(
    @Param('id') id: string,
    @Body() body: VehiclePhotoBatchDto,
  ) {
    return this.appointmentService.uploadVehiclePhotos(id, body);
  }

  @Post(':id/vehicle-review')
  reviewVehicle(
    @Param('id') id: string,
    @Body() body: ReviewVehicleInspectionDto,
  ) {
    return this.appointmentService.reviewVehicleInspection(id, body);
  }

  @Post(':id/gate-approve')
  approveGate(@Param('id') id: string, @Body() body: ApproveGateEntryDto) {
    return this.appointmentService.approveGateEntry(id, body);
  }

  @Post(':id/confirm-unload')
  confirmUnload(@Param('id') id: string, @Body() body: ConfirmUnloadDto) {
    return this.appointmentService.confirmUnload(id, body);
  }

  @Post(':id/request-fee-exit-approval')
  requestFeeExitApproval(
    @Param('id') id: string,
    @Body() body: ApproveGateEntryDto,
  ) {
    return this.appointmentService.requestFeeExitApproval(id, body.operatorId);
  }

  @Post(':id/approve-fee-exit')
  approveFeeExit(
    @Param('id') id: string,
    @Body() body: ApproveGateEntryDto,
  ) {
    return this.appointmentService.approveFeeExit(id, body.operatorId);
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string) {
    return this.appointmentService.cancel(id);
  }
}
