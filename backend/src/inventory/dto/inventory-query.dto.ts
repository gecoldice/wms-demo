import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export class InventoryQueryDto {
  @IsOptional()
  @IsUUID()
  ownerId?: string;

  @IsOptional() @IsString() customerOrderNo?: string;
  @IsOptional() @IsString() ownerMaterialNo?: string;
  @IsOptional() @IsString() batchNo?: string;
  @IsOptional() @IsString() nameCn?: string;
  @IsOptional() @IsString() nameEn?: string;
  @IsOptional() @IsDateString() inboundDate?: string;
  @IsOptional() @IsString() warehouseName?: string;
  @IsOptional() @IsString() zoneName?: string;
  @IsOptional() @IsString() cargoCategory?: string;
  @IsOptional() @IsString() dgClass?: string;
  @IsOptional() @IsString() goodsStatus?: string;
  @IsOptional() @IsString() sbu?: string;
  @IsOptional() @IsString() ub?: string;
  @IsOptional() @IsString() purchaseOrderNo?: string;
  @IsOptional() @IsString() factoryCode?: string;
  @IsOptional() @IsString() locationCode?: string;
  @IsOptional() @IsString() pidNo?: string;
  @IsOptional() @IsString() bondedType?: string;
  @IsOptional() @IsString() palletSlipNo?: string;
  @IsOptional() @IsString() palletBarcode?: string;
  @IsOptional() @IsString() cartonNo?: string;
  @IsOptional() @IsString() accountingNo?: string;
  @IsOptional() @IsDateString() expiryDate?: string;
  @IsOptional() @IsString() controlType?: string;
  @IsOptional() @IsString() customsDeclarationNo?: string;
  @IsOptional() @IsString() unNo?: string;
  @IsOptional() @IsString() ownerBizType?: string;
  @IsOptional() @IsString() ownerCargoType?: string;
  @IsOptional() @IsUUID() locationId?: string;
  @IsOptional() @IsUUID() skuId?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) pageSize?: number = 20;
}

export class InventoryTransactionsQueryDto {
  @IsOptional()
  @IsUUID()
  ownerId?: string;

  @IsOptional() @IsUUID() inventoryId?: string;
  @IsOptional() @IsString() txnType?: string;
  @IsOptional() @IsString() refType?: string;
  @IsOptional() @IsUUID() refId?: string;
  @IsOptional() @IsDateString() createdFrom?: string;
  @IsOptional() @IsDateString() createdTo?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) pageSize?: number = 20;
}
