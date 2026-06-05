import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class CostPriceQueryDto {
  @IsOptional()
  @IsString()
  keyword?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  cargoClass?: string;
}

export class UpsertCostPriceDto {
  @IsOptional()
  @IsString()
  @MaxLength(32)
  code?: string;

  @IsOptional()
  @IsString()
  feeCode?: string;

  @IsString()
  @MaxLength(128)
  feeName!: string;

  @IsString()
  @MaxLength(64)
  category!: string;

  @IsString()
  @MaxLength(64)
  billingUnit!: string;

  @IsOptional()
  @IsString()
  serviceItem?: string;

  @IsOptional()
  @IsString()
  cargoClass?: string;

  @IsNumber()
  unitPrice!: number;

  @IsOptional()
  @IsNumber()
  priceMin?: number;

  @IsOptional()
  @IsNumber()
  priceMax?: number;

  @IsOptional()
  @IsNumber()
  tempCoeff?: number;

  @IsOptional()
  @IsDateString()
  effectiveFrom?: string;

  @IsOptional()
  @IsDateString()
  effectiveTo?: string;

  @IsOptional()
  @IsString()
  remark?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CustomerQuoteQueryDto {
  @IsOptional()
  @IsString()
  keyword?: string;
}

export class UpsertCustomerQuoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(32)
  code?: string;

  @IsOptional()
  @IsString()
  feeCode?: string;

  @IsString()
  @MaxLength(128)
  feeName!: string;

  @IsString()
  @MaxLength(64)
  category!: string;

  @IsString()
  @MaxLength(64)
  billingUnit!: string;

  @IsOptional()
  @IsString()
  serviceItem?: string;

  @IsOptional()
  @IsString()
  cargoClass?: string;

  @IsNumber()
  unitPrice!: number;

  @IsOptional()
  @IsNumber()
  tempCoeff?: number;

  @IsOptional()
  @IsDateString()
  effectiveFrom?: string;

  @IsOptional()
  @IsDateString()
  effectiveTo?: string;

  @IsOptional()
  @IsString()
  remark?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class StatementQueryDto {
  @IsOptional()
  @IsUUID()
  ownerId?: string;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  keyword?: string;
}

export class CreateStatementDto {
  @IsUUID()
  ownerId!: string;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsDateString()
  periodStart?: string;

  @IsOptional()
  @IsDateString()
  periodEnd?: string;

  @IsOptional()
  @IsIn(['T+0', 'T+1'])
  billingMode?: string;

  @IsOptional()
  @IsString()
  remark?: string;
}

export class BindOrderItemDto {
  @IsIn(['INBOUND', 'OUTBOUND'])
  orderType!: 'INBOUND' | 'OUTBOUND';

  @IsUUID()
  orderId!: string;
}

export class BindOrdersDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BindOrderItemDto)
  orders!: BindOrderItemDto[];
}

export class BillableOrderQueryDto {
  @IsOptional()
  @IsUUID()
  ownerId?: string;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsString()
  orderType?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  keyword?: string;
}
