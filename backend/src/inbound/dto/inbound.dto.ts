import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateInboundAsnDto {
  @IsUUID()
  ownerId!: string;

  @IsString()
  asnNo!: string;

  @IsOptional() @IsUUID() supplierId?: string;
  @IsOptional() @IsDateString() expectedArrivalDate?: string;
  @IsOptional() @IsString() purchaseOrderNo?: string;
  @IsOptional() @IsString() factoryCode?: string;
}

export class InboundOrderLineDto {
  @IsUUID()
  skuId!: string;

  @IsString()
  ownerMaterialNo!: string;

  @IsOptional() @IsString() batchNo?: string;
  @IsOptional() @IsBoolean() requiresQc?: boolean;
  @IsOptional() @IsDateString() productionDate?: string;
  @IsOptional() @IsDateString() expiryDate?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) serialNumbers?: string[];

  @Type(() => Number)
  @IsNumber()
  @Min(0.000001)
  expectedQty!: number;
}

export class CreateInboundOrderDto {
  @IsUUID()
  ownerId!: string;

  @IsOptional() @IsUUID() asnId?: string;

  @IsUUID()
  warehouseId!: string;

  @IsOptional() @IsUUID() customerId?: string;
  @IsOptional() @IsString() purchaseOrderNo?: string;
  @IsOptional() @IsString() customerOrderNo?: string;
  @IsOptional() @IsString() deliveryNoteNo?: string;
  @IsOptional() @IsUUID() supplierId?: string;
  @IsOptional() @IsString() driverPhone?: string;
  @IsOptional() @IsString() driverName?: string;
  @IsOptional() @IsString() licensePlate?: string;
  @IsOptional() @IsDateString() expectedArrivalDate?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InboundOrderLineDto)
  lines!: InboundOrderLineDto[];
}

export class UpdateInboundOrderDto {
  @IsOptional() @IsUUID() asnId?: string;

  @IsUUID()
  warehouseId!: string;

  @IsOptional() @IsUUID() customerId?: string;
  @IsOptional() @IsString() purchaseOrderNo?: string;
  @IsOptional() @IsString() customerOrderNo?: string;
  @IsOptional() @IsString() deliveryNoteNo?: string;
  @IsOptional() @IsUUID() supplierId?: string;
  @IsOptional() @IsString() driverPhone?: string;
  @IsOptional() @IsString() driverName?: string;
  @IsOptional() @IsString() licensePlate?: string;
  @IsOptional() @IsDateString() expectedArrivalDate?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InboundOrderLineDto)
  lines!: InboundOrderLineDto[];
}

export class StartReceiveDto {
  @IsOptional() @IsUUID() operatorId?: string;
}

export class ReceiveLineDto {
  @IsUUID()
  lineId!: string;

  @IsUUID()
  locationId!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.000001)
  qty!: number;

  @IsString()
  idempotencyKey!: string;

  @IsOptional() @IsString() goodsStatusCode?: string;
  @IsOptional() @IsString() palletBarcode?: string;
  @IsOptional() @IsString() cartonNo?: string;
  @IsOptional() @IsUUID() operatorId?: string;
}

export class ReceiveInboundDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceiveLineDto)
  lines!: ReceiveLineDto[];
}

export class CreatePutawayTaskDto {
  @IsUUID()
  receiveLineId!: string;

  @IsUUID()
  toLocationId!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.000001)
  qty!: number;

  @IsOptional() @IsString() goodsStatusCode?: string;
}

export class CreatePutawayTasksDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreatePutawayTaskDto)
  tasks!: CreatePutawayTaskDto[];
}

export class ConfirmPutawayDto {
  @IsOptional() @IsString() goodsStatusCode?: string;
  @IsOptional() @IsUUID() operatorId?: string;
  @IsOptional() @IsString() idempotencyKey?: string;
}

export class InboundOrderQueryDto {
  @IsOptional()
  @IsUUID()
  ownerId?: string;

  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsString() orderNo?: string;
  @IsOptional() @IsString() ownerMaterialNo?: string;
  @IsOptional() @IsString() batchNo?: string;
  @IsOptional() @IsString() goodsStatus?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) pageSize?: number = 20;
}

export class PublishOrderDto {
  @IsOptional() @IsBoolean() skipNotify?: boolean;
}

export class CreateExceptionDto {
  @IsUUID()
  ownerId!: string;

  @IsString()
  refType!: string;

  @IsUUID()
  refId!: string;

  @IsOptional() @IsString() refNo?: string;
  @IsOptional() @IsUUID() skuId?: string;
  @IsOptional() @IsString() ownerMaterialNo?: string;
  @IsString()
  exceptionType!: string;

  @IsOptional() @Type(() => Number) @IsNumber() exceptionQty?: number;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsUUID() operatorId?: string;
}

export class HandleExceptionDto {
  @IsString()
  handleResult!: string;

  @IsOptional() @IsString() handleNote?: string;
  @IsOptional() @IsUUID() approvedBy?: string;
}

export class SubmitIqcDto {
  @IsUUID()
  lineId!: string;

  @IsOptional() @Type(() => Number) @IsNumber() sampleQty?: number;
  @IsString()
  result!: string;

  @IsOptional() @IsString() remark?: string;
  @IsOptional() @IsUUID() inspectedBy?: string;
}

export class PrintPalletLabelDto {
  @IsUUID()
  lineId!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.000001)
  qty!: number;

  @IsOptional() @IsUUID() printedBy?: string;
}

export class ScanReceiveDto {
  @IsString()
  barcode!: string;

  @IsUUID()
  locationId!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.000001)
  qty!: number;

  @IsString()
  idempotencyKey!: string;

  @IsOptional() @IsString() goodsStatusCode?: string;
  @IsOptional() @IsUUID() operatorId?: string;
  @IsOptional() @IsBoolean() isPda?: boolean;
}
