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

export class CustomerContactInfoDto {
  @IsOptional() @IsString() @MaxLength(64) primaryContact?: string;
  @IsOptional() @IsString() @MaxLength(64) position?: string;
  @IsOptional() @IsString() @MaxLength(32) phone?: string;
  @IsOptional() @IsString() @MaxLength(128) email?: string;
  @IsOptional() @IsString() @MaxLength(64) emergencyContact?: string;
  @IsOptional() @IsString() @MaxLength(32) notifyPreference?: string;
}

export class CustomerInvoiceInfoDto {
  @IsOptional() @IsString() @MaxLength(128) invoiceTitle?: string;
  @IsOptional() @IsString() @MaxLength(32) taxId?: string;
  @IsOptional() @IsString() @MaxLength(32) regPhone?: string;
  @IsOptional() @IsString() @MaxLength(256) taxAddress?: string;
  @IsOptional() @IsString() @MaxLength(128) bankName?: string;
  @IsOptional() @IsString() @MaxLength(64) bankAccount?: string;
}

export class CustomerFinanceInfoDto {
  @IsOptional() @IsString() @MaxLength(16) currency?: string;
  @IsOptional() @IsString() @MaxLength(32) settlementMethod?: string;
  @IsOptional() @IsString() @MaxLength(32) paymentDays?: string;
  @IsOptional() @IsString() @MaxLength(32) creditLimit?: string;
  @IsOptional() @IsString() @MaxLength(32) invoiceType?: string;
  @IsOptional() @ValidateNested() @Type(() => CustomerInvoiceInfoDto) invoiceInfo?: CustomerInvoiceInfoDto;
}

export class CustomerContractInfoDto {
  @IsOptional() @IsString() @MaxLength(64) contractNo?: string;
  @IsOptional() @IsString() @MaxLength(32) validFrom?: string;
  @IsOptional() @IsString() @MaxLength(32) validTo?: string;
  @IsOptional() @IsString() @MaxLength(64) rateTemplate?: string;
  @IsOptional() @IsString() additionalAgreements?: string;
  @IsOptional() @IsString() @MaxLength(512) attachmentUrl?: string;
}

export class CustomerBusinessRulesDto {
  @IsOptional() @IsBoolean() allowCrossDock?: boolean;
  @IsOptional() @IsBoolean() allowReturn?: boolean;
  @IsOptional() @IsString() @MaxLength(32) returnValidDays?: string;
  @IsOptional() @IsString() @MaxLength(64) preferredShipChannel?: string;
  @IsOptional() @IsString() @MaxLength(64) inventoryReserveStrategy?: string;
  @IsOptional() @IsBoolean() creditControlEnabled?: boolean;
  @IsOptional() @IsBoolean() allowNegativeStock?: boolean;
  @IsOptional() @IsString() dailyReportRecipients?: string;
}

export class CustomerComplianceInfoDto {
  @IsOptional() @IsString() @MaxLength(512) licenseAttachment?: string;
  @IsOptional() @IsString() @MaxLength(512) legalIdAttachment?: string;
  @IsOptional() @IsString() @MaxLength(128) industryLicense?: string;
  @IsOptional() @IsString() @MaxLength(32) licenseValidTo?: string;
  @IsOptional() @IsBoolean() supplierAuditPassed?: boolean;
  @IsOptional() @IsBoolean() blacklistFlag?: boolean;
}

export class CreateCustomerProfileDto {
  @IsOptional() @IsUUID() ownerId?: string;
  @IsOptional() @IsString() @MaxLength(32) code?: string;
  @IsString() @MinLength(1) @MaxLength(128) name!: string;
  @IsOptional() @IsString() @MaxLength(64) shortName?: string;
  @IsOptional() @IsString() @MaxLength(18) creditCode?: string;
  @IsOptional() @IsString() @MaxLength(64) legalPerson?: string;
  @IsOptional() @IsString() @MaxLength(256) regAddress?: string;
  @IsOptional() @IsString() businessAddress?: string;
  @IsOptional() @IsString() @MaxLength(32) customerType?: string;
  @IsOptional() @IsString() @MaxLength(64) industry?: string;
  @IsOptional() @IsString() @MaxLength(32) customerStatus?: string;
  @IsOptional() @ValidateNested() @Type(() => CustomerContactInfoDto) contactInfo?: CustomerContactInfoDto;
  @IsOptional() @ValidateNested() @Type(() => CustomerFinanceInfoDto) financeInfo?: CustomerFinanceInfoDto;
  @IsOptional() @ValidateNested() @Type(() => CustomerContractInfoDto) contractInfo?: CustomerContractInfoDto;
  @IsOptional() @ValidateNested() @Type(() => CustomerBusinessRulesDto) businessRules?: CustomerBusinessRulesDto;
  @IsOptional() @ValidateNested() @Type(() => CustomerComplianceInfoDto) complianceInfo?: CustomerComplianceInfoDto;
  @IsOptional() @IsString() @MaxLength(32) customerSource?: string;
  @IsOptional() @IsString() @MaxLength(32) customerLevel?: string;
  @IsOptional() @IsString() @MaxLength(64) estimatedOrders?: string;
  @IsOptional() @IsString() @MaxLength(64) estimatedFee?: string;
  @IsOptional() @IsString() remark?: string;
  @IsOptional() @IsString() @MaxLength(64) regCapital?: string;
  @IsOptional() @IsString() @MaxLength(32) establishDate?: string;
  @IsOptional() @IsString() businessScope?: string;
  @IsOptional() @IsString() @MaxLength(32) regStatus?: string;
  @IsOptional() @IsString() @MaxLength(32) apiSource?: string;
  @IsOptional() @IsString() contact?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateCustomerProfileDto {
  @IsOptional() @IsString() @MaxLength(128) name?: string;
  @IsOptional() @IsString() @MaxLength(64) shortName?: string;
  @IsOptional() @IsString() @MaxLength(18) creditCode?: string;
  @IsOptional() @IsString() @MaxLength(64) legalPerson?: string;
  @IsOptional() @IsString() @MaxLength(256) regAddress?: string;
  @IsOptional() @IsString() businessAddress?: string;
  @IsOptional() @IsString() @MaxLength(32) customerType?: string;
  @IsOptional() @IsString() @MaxLength(64) industry?: string;
  @IsOptional() @IsString() @MaxLength(32) customerStatus?: string;
  @IsOptional() @ValidateNested() @Type(() => CustomerContactInfoDto) contactInfo?: CustomerContactInfoDto;
  @IsOptional() @ValidateNested() @Type(() => CustomerFinanceInfoDto) financeInfo?: CustomerFinanceInfoDto;
  @IsOptional() @ValidateNested() @Type(() => CustomerContractInfoDto) contractInfo?: CustomerContractInfoDto;
  @IsOptional() @ValidateNested() @Type(() => CustomerBusinessRulesDto) businessRules?: CustomerBusinessRulesDto;
  @IsOptional() @ValidateNested() @Type(() => CustomerComplianceInfoDto) complianceInfo?: CustomerComplianceInfoDto;
  @IsOptional() @IsString() @MaxLength(32) customerSource?: string;
  @IsOptional() @IsString() @MaxLength(32) customerLevel?: string;
  @IsOptional() @IsString() @MaxLength(64) estimatedOrders?: string;
  @IsOptional() @IsString() @MaxLength(64) estimatedFee?: string;
  @IsOptional() @IsString() remark?: string;
  @IsOptional() @IsString() @MaxLength(64) regCapital?: string;
  @IsOptional() @IsString() @MaxLength(32) establishDate?: string;
  @IsOptional() @IsString() businessScope?: string;
  @IsOptional() @IsString() @MaxLength(32) regStatus?: string;
  @IsOptional() @IsString() @MaxLength(32) apiSource?: string;
  @IsOptional() @IsString() contact?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
