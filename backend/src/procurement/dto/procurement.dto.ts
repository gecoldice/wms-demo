import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateMaterialCategoryDto {
  @IsOptional() @IsUUID() parentId?: string;
  @IsString() @MinLength(1) @MaxLength(32) code!: string;
  @IsString() @MinLength(1) @MaxLength(64) name!: string;
  @IsOptional() @IsNumber() level?: number;
  @IsOptional() @IsNumber() sortOrder?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateMaterialCategoryDto {
  @IsOptional() @IsString() @MaxLength(64) name?: string;
  @IsOptional() @IsNumber() sortOrder?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class CreateMaterialDto {
  @IsOptional() @IsString() @MaxLength(32) code?: string;
  @IsString() @MinLength(1) @MaxLength(128) name!: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsString() @MaxLength(128) spec?: string;
  @IsString() @MinLength(1) @MaxLength(32) unit!: string;
  @IsOptional() @IsString() @MaxLength(16) stockPolicy?: string;
  @IsOptional() @IsNumber() @Min(0) safetyStockQty?: number;
  @IsOptional() @IsNumber() @Min(0) maxStockQty?: number;
  @IsOptional() @IsUUID() defaultSupplierId?: string;
  @IsOptional() @IsNumber() @Min(0) unitPrice?: number;
  @IsOptional() @IsUUID() warehouseId?: string;
  @IsOptional() @IsUUID() locationId?: string;
  @IsOptional() @IsString() remark?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateMaterialDto {
  @IsOptional() @IsString() @MaxLength(128) name?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsString() @MaxLength(128) spec?: string;
  @IsOptional() @IsString() @MaxLength(32) unit?: string;
  @IsOptional() @IsString() @MaxLength(16) stockPolicy?: string;
  @IsOptional() @IsNumber() @Min(0) safetyStockQty?: number;
  @IsOptional() @IsNumber() @Min(0) maxStockQty?: number;
  @IsOptional() @IsUUID() defaultSupplierId?: string;
  @IsOptional() @IsNumber() @Min(0) unitPrice?: number;
  @IsOptional() @IsUUID() warehouseId?: string;
  @IsOptional() @IsUUID() locationId?: string;
  @IsOptional() @IsString() remark?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class MaterialReceiptLineDto {
  @IsUUID() materialId!: string;
  @IsNumber() @Min(0) expectedQty!: number;
  @IsOptional() @IsNumber() @Min(0) receivedQty?: number;
  @IsOptional() @IsNumber() @Min(0) unitPrice?: number;
  @IsOptional() @IsString() @MaxLength(64) batchNo?: string;
}

export class CreateMaterialReceiptDto {
  @IsUUID() supplierId!: string;
  @IsUUID() warehouseId!: string;
  @IsOptional() @IsString() remark?: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => MaterialReceiptLineDto) lines!: MaterialReceiptLineDto[];
}

export class CreateOrderMaterialLineDto {
  @IsUUID() materialId!: string;
  @IsNumber() @Min(0) requestedQty!: number;
  @IsOptional() @IsString() @MaxLength(32) unit?: string;
  @IsOptional() @IsString() remark?: string;
}

export class CheckStockDto {
  @IsArray() @IsUUID('4', { each: true }) lineIds!: string[];
}

export class SubmitApprovalDto {
  @IsString() @MaxLength(16) refType!: string;
  @IsUUID() refId!: string;
  @IsArray() @IsUUID('4', { each: true }) lineIds!: string[];
}

export class FulfillLinesDto {
  @IsArray() @IsUUID('4', { each: true }) lineIds!: string[];
}

export class RejectLineDto {
  @IsOptional() @IsString() comment?: string;
}

export class ApproveLineDto {
  @IsOptional() @IsString() comment?: string;
}

export class CreatePurchaseRequestDto {
  @IsUUID() materialId!: string;
  @IsOptional() @IsUUID() supplierId?: string;
  @IsNumber() @Min(0) shortageQty!: number;
  @IsOptional() @IsString() @MaxLength(16) refType?: string;
  @IsOptional() @IsUUID() refId?: string;
  @IsOptional() @IsDateString() expectedDeliveryDate?: string;
}
