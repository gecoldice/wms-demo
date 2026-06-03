import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export const UNIT_CATEGORIES = ['MEASURE', 'BILLING', 'PACKAGING', 'TIME', 'TEMPERATURE'] as const;

export class CreateUnitDefinitionDto {
  @IsString() @MinLength(1) @MaxLength(32) category!: string;
  @IsString() @MinLength(1) @MaxLength(32) subCategory!: string;
  @IsOptional() @IsString() @MaxLength(64) unitCode?: string;
  @IsOptional() @IsString() @MaxLength(32) unitSymbol?: string;
  @IsString() @MinLength(1) @MaxLength(128) nameCn!: string;
  @IsOptional() @IsString() @MaxLength(128) nameEn?: string;
  @IsOptional() @IsString() remark?: string;
  @IsOptional() @IsString() @MaxLength(64) createdBy?: string;
  @IsOptional() @IsString() @MaxLength(64) createdById?: string;
}

export class UpdateUnitDefinitionDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(32) category?: string;
  @IsOptional() @IsString() @MaxLength(32) subCategory?: string;
  @IsOptional() @IsString() @MaxLength(32) unitSymbol?: string;
  @IsOptional() @IsString() @MaxLength(128) nameCn?: string;
  @IsOptional() @IsString() @MaxLength(128) nameEn?: string;
  @IsOptional() @IsString() remark?: string;
  @IsOptional() @IsString() @MaxLength(64) updatedBy?: string;
  @IsOptional() @IsString() @MaxLength(64) updatedById?: string;
}

export class UnitDefinitionQueryDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(32) category?: string;
  @IsOptional() @IsString() subCategory?: string;
  @IsOptional() @IsString() unitCode?: string;
  @IsOptional() @IsString() nameCn?: string;
  @IsOptional() @IsString() nameEn?: string;
  @IsOptional() @IsString() remark?: string;
  @IsOptional() @IsString() keyword?: string;
}
