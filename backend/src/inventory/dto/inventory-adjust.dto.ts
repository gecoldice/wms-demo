import { Type } from 'class-transformer';
import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export class InventoryAdjustDto {
  @IsUUID()
  ownerId!: string;

  @IsUUID()
  inventoryId!: string;

  @Type(() => Number)
  @IsNumber()
  qtyDelta!: number;

  @IsString()
  reasonCode!: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) version?: number;

  @IsOptional() @IsString() refType?: string;
  @IsOptional() @IsUUID() refId?: string;
  @IsOptional() @IsUUID() refLineId?: string;
  @IsOptional() @IsUUID() operatorId?: string;
  @IsOptional() @IsString() idempotencyKey?: string;
  @IsOptional() @IsString() remark?: string;
}
