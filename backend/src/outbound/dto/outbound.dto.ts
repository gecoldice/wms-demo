import { Type } from 'class-transformer';
import {
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export class OutboundOrderLineDto {
  @IsUUID()
  skuId!: string;

  @IsString()
  ownerMaterialNo!: string;

  @IsOptional()
  @IsString()
  batchNo?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.000001)
  orderedQty!: number;
}

export class CreateOutboundOrderDto {
  @IsUUID()
  ownerId!: string;

  @IsUUID()
  warehouseId!: string;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsString()
  customerOrderNo?: string;

  @IsOptional()
  @IsString()
  driverPhone?: string;

  @IsOptional()
  @IsString()
  driverName?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OutboundOrderLineDto)
  lines!: OutboundOrderLineDto[];
}

export class PublishOutboundOrderDto {
  @IsOptional()
  skipNotify?: boolean;
}

export class ClaimOutboundDto {
  @IsUUID()
  operatorId!: string;
}

export class ScanPickDto {
  @IsUUID()
  pickTaskId!: string;

  @IsString()
  locationCode!: string;

  @IsString()
  skuBarcode!: string;

  @IsOptional()
  @IsString()
  batchNo?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.000001)
  pickedQty?: number;

  @IsString()
  idempotencyKey!: string;

  @IsOptional()
  @IsUUID()
  operatorId?: string;
}

export class HandleOutboundExceptionDto {
  @IsString()
  handleResult!: string;

  @IsOptional()
  @IsString()
  handleNote?: string;

  @IsOptional()
  @IsUUID()
  approvedBy?: string;
}

export class CreateOutboundExceptionDto {
  @IsUUID()
  ownerId!: string;

  @IsString()
  refType!: string;

  @IsUUID()
  refId!: string;

  @IsOptional()
  @IsString()
  refNo?: string;

  @IsOptional()
  @IsUUID()
  skuId?: string;

  @IsOptional()
  @IsString()
  ownerMaterialNo?: string;

  @IsString()
  exceptionType!: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  exceptionQty?: number;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsUUID()
  operatorId?: string;
}

export class PickTaskConfirmDto {
  @IsUUID()
  pickTaskId!: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.000001)
  pickedQty?: number;

  @IsOptional()
  @IsString()
  idempotencyKey?: string;

  @IsOptional()
  @IsString()
  locationCode?: string;

  @IsOptional()
  @IsString()
  cartonNo?: string;
}

export class PickOutboundDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PickTaskConfirmDto)
  tasks!: PickTaskConfirmDto[];

  @IsOptional()
  @IsUUID()
  operatorId?: string;
}

export class VerifyRecordDto {
  @IsUUID()
  pickTaskId!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.000001)
  verifiedQty!: number;

  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

export class VerifyOutboundDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => VerifyRecordDto)
  records!: VerifyRecordDto[];

  @IsOptional()
  @IsUUID()
  operatorId?: string;
}

export class ConfirmShipDto {
  @IsOptional()
  @IsString()
  idempotencyKey?: string;

  @IsOptional()
  @IsUUID()
  operatorId?: string;
}

export class OutboundOrderQueryDto {
  @IsOptional()
  @IsUUID()
  ownerId?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  orderNo?: string;

  @IsOptional()
  @IsString()
  customerOrderNo?: string;

  @IsOptional()
  @IsString()
  ownerMaterialNo?: string;

  @IsOptional()
  @IsString()
  batchNo?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  pageSize?: number;
}
