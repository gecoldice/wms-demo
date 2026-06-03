import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export class QueryTimeSlotsDto {
  @IsUUID()
  warehouseId!: string;

  @IsDateString()
  date!: string;
}

export class CreateAppointmentDto {
  @IsOptional() @IsUUID() ownerId?: string;
  @IsOptional() @IsUUID() inboundOrderId?: string;
  @IsUUID()
  warehouseId!: string;

  @IsString()
  driverName!: string;

  @IsString()
  driverPhone!: string;

  @IsString()
  plateNumber!: string;

  @IsOptional() @IsBoolean() isHazmat?: boolean;
  @IsDateString()
  slotDate!: string;

  @IsString()
  slotStart!: string;

  @IsString()
  slotEnd!: string;

  @IsOptional() @IsBoolean() confirmedBusyWarning?: boolean;
  @IsOptional() @IsString() poOrderNo?: string;
  @IsOptional() @IsString() deliveryNoteNo?: string;
  @IsOptional() @IsString() idCardUrl?: string;
  @IsOptional() @IsString() drivingLicenseUrl?: string;
  @IsOptional() @IsString() vehicleLicenseUrl?: string;
  @IsOptional() @IsString() transportPermitUrl?: string;
  @IsOptional() @IsString() escortCertUrl?: string;
  @IsOptional() @IsString() orderPhotoUrl?: string;
}

export class SubmitAppointmentDto {
  @IsOptional() @IsBoolean() confirmedBusyWarning?: boolean;
}

export class UploadVehiclePhotoDto {
  @IsString()
  photoType!: string;

  @IsString()
  photoUrl!: string;
}

export class ReviewVehicleInspectionDto {
  @IsString()
  status!: string;

  @IsOptional() @IsString() reviewNote?: string;
  @IsOptional() @IsUUID() reviewedBy?: string;
}

export class MatchPoOrderDto {
  @IsOptional() @IsString() poOrderNo?: string;
  @IsOptional() @IsString() deliveryNoteNo?: string;
  @IsOptional() @IsString() orderPhotoUrl?: string;
  @IsOptional() @IsUUID() ownerId?: string;
}

export class GeoCheckInDto {
  @Type(() => Number)
  @IsNumber()
  lat!: number;

  @Type(() => Number)
  @IsNumber()
  lng!: number;
}

export class GateVerifyDto {
  @IsString()
  plateNumber!: string;

  @IsOptional() @IsDateString() date?: string;
}

export class GateExitDto {
  @IsString()
  plateNumber!: string;

  @IsOptional() @IsBoolean() feePaid?: boolean;
  @IsOptional() @IsBoolean() feeApproved?: boolean;
  @IsOptional() @IsUUID() operatorId?: string;
}

export class ApproveGateEntryDto {
  @IsOptional() @IsUUID() operatorId?: string;
}

export class ConfirmUnloadDto {
  @IsOptional() @IsUUID() operatorId?: string;
  @IsOptional() @IsBoolean() feePaid?: boolean;
}

export class OcrPoOrderDto {
  @IsString()
  imageUrl!: string;
}

export class AppointmentQueryDto {
  @IsOptional() @IsUUID() warehouseId?: string;
  @IsOptional() @IsUUID() ownerId?: string;
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsString() plateNumber?: string;
  @IsOptional() @IsDateString() slotDate?: string;
}

export class CreateDockBerthDto {
  @IsUUID()
  warehouseId!: string;

  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  capacity!: number;
}

export class VehiclePhotoBatchDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UploadVehiclePhotoDto)
  photos!: UploadVehiclePhotoDto[];
}
