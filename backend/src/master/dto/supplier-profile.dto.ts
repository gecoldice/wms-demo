import {
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SupplierContactInfoDto {
  @IsOptional() @IsString() @MaxLength(64) primaryContact?: string;
  @IsOptional() @IsString() @MaxLength(64) position?: string;
  @IsOptional() @IsString() @MaxLength(32) phone?: string;
  @IsOptional() @IsString() @MaxLength(128) email?: string;
  @IsOptional() @IsString() @MaxLength(64) emergencyContact?: string;
  @IsOptional() @IsString() @MaxLength(32) notifyPreference?: string;
}

export class SupplierProcurementRulesDto {
  @IsOptional() @IsBoolean() requireAsn?: boolean;
  @IsOptional() leadTimeDays?: number;
}

export class CreateSupplierProfileDto {
  @IsOptional() @IsUUID() ownerId?: string;
  @IsOptional() @IsString() @MaxLength(32) code?: string;
  @IsString() @MinLength(1) @MaxLength(128) name!: string;
  @IsOptional() @IsString() @MaxLength(64) shortName?: string;
  @IsOptional() @IsString() @MaxLength(18) creditCode?: string;
  @IsOptional() @IsString() @MaxLength(64) legalPerson?: string;
  @IsOptional() @IsString() @MaxLength(256) regAddress?: string;
  @IsOptional() @IsString() businessAddress?: string;
  @IsOptional() @IsString() @MaxLength(32) supplierType?: string;
  @IsOptional() @IsString() @MaxLength(64) industry?: string;
  @IsOptional() @IsString() @MaxLength(32) supplierStatus?: string;
  @IsOptional() @ValidateNested() @Type(() => SupplierContactInfoDto) contactInfo?: SupplierContactInfoDto;
  @IsOptional() @ValidateNested() @Type(() => SupplierProcurementRulesDto) procurementRules?: SupplierProcurementRulesDto;
  @IsOptional() @IsObject() financeInfo?: Record<string, unknown>;
  @IsOptional() @IsObject() complianceInfo?: Record<string, unknown>;
  @IsOptional() @IsString() remark?: string;
  @IsOptional() @IsString() @MaxLength(64) regCapital?: string;
  @IsOptional() @IsString() @MaxLength(32) establishDate?: string;
  @IsOptional() @IsString() businessScope?: string;
  @IsOptional() @IsString() @MaxLength(32) regStatus?: string;
  @IsOptional() @IsString() @MaxLength(32) apiSource?: string;
  @IsOptional() @IsString() contact?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateSupplierProfileDto {
  @IsOptional() @IsString() @MaxLength(128) name?: string;
  @IsOptional() @IsString() @MaxLength(64) shortName?: string;
  @IsOptional() @IsString() @MaxLength(18) creditCode?: string;
  @IsOptional() @IsString() @MaxLength(64) legalPerson?: string;
  @IsOptional() @IsString() @MaxLength(256) regAddress?: string;
  @IsOptional() @IsString() businessAddress?: string;
  @IsOptional() @IsString() @MaxLength(32) supplierType?: string;
  @IsOptional() @IsString() @MaxLength(64) industry?: string;
  @IsOptional() @IsString() @MaxLength(32) supplierStatus?: string;
  @IsOptional() @ValidateNested() @Type(() => SupplierContactInfoDto) contactInfo?: SupplierContactInfoDto;
  @IsOptional() @ValidateNested() @Type(() => SupplierProcurementRulesDto) procurementRules?: SupplierProcurementRulesDto;
  @IsOptional() @IsObject() financeInfo?: Record<string, unknown>;
  @IsOptional() @IsObject() complianceInfo?: Record<string, unknown>;
  @IsOptional() @IsString() remark?: string;
  @IsOptional() @IsString() @MaxLength(64) regCapital?: string;
  @IsOptional() @IsString() @MaxLength(32) establishDate?: string;
  @IsOptional() @IsString() businessScope?: string;
  @IsOptional() @IsString() @MaxLength(32) regStatus?: string;
  @IsOptional() @IsString() @MaxLength(32) apiSource?: string;
  @IsOptional() @IsString() contact?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
