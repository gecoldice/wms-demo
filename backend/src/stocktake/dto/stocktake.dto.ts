import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import type { StocktakeTypeValue } from '../stocktake.constants';

export class StocktakeScopeDto {
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  locationIds?: string[];

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  skuIds?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  ownerMaterialNos?: string[];
}

export class CreateStocktakeDto {
  @IsUUID()
  ownerId!: string;

  @IsUUID()
  warehouseId!: string;

  @IsString()
  type!: StocktakeTypeValue;

  @IsOptional()
  @ValidateNested()
  @Type(() => StocktakeScopeDto)
  scope?: StocktakeScopeDto;

  /** 动态盘点：回溯流水天数，默认 7 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  dynamicDays?: number;

  @IsOptional()
  @IsString()
  remark?: string;
}

export class CountStocktakeLineDto {
  @IsUUID()
  lineId!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  countedQty!: number;
}

export class CountStocktakeDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CountStocktakeLineDto)
  lines!: CountStocktakeLineDto[];

  @IsOptional()
  @IsUUID()
  operatorId?: string;
}

export class CompleteStocktakeDto {
  @IsOptional()
  @IsUUID()
  approvedBy?: string;

  @IsOptional()
  @IsUUID()
  operatorId?: string;
}

export class StocktakeListQueryDto {
  @IsOptional()
  @IsUUID()
  ownerId?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  type?: string;
}
