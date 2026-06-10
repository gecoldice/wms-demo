import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SkuUnitDto {
  @IsOptional() @IsString() @MaxLength(32) unitCode?: string;
  @IsOptional() @IsString() @MaxLength(32) unitName?: string;
  @IsOptional() @IsString() @MaxLength(16) unitType?: string;
  @IsOptional() @IsNumber() conversionRate?: number;
  @IsOptional() @IsString() @MaxLength(16) status?: string;
}

export class SkuPackagingSpecDto {
  @IsOptional() @IsString() @MaxLength(32) specCode?: string;
  @IsOptional() @IsString() @MaxLength(64) specName?: string;
  @IsOptional() @IsString() @MaxLength(16) packagingType?: string;
  @IsOptional() @IsInt() level?: number;
  @IsOptional() @IsNumber() length?: number;
  @IsOptional() @IsNumber() width?: number;
  @IsOptional() @IsNumber() height?: number;
  @IsOptional() @IsNumber() netWeight?: number;
  @IsOptional() @IsNumber() grossWeight?: number;
  @IsOptional() @IsNumber() volume?: number;
  @IsOptional() @IsNumber() capacity?: number;
  @IsOptional() @IsString() @MaxLength(32) material?: string;
  @IsOptional() @IsString() @MaxLength(64) sealingReq?: string;
  @IsOptional() @IsString() @MaxLength(64) stackingStd?: string;
  @IsOptional() @IsNumber() packQty?: number;
  @IsOptional() @IsString() @MaxLength(128) barcode?: string;
  @IsOptional() @IsString() @MaxLength(16) status?: string;
}

export class SkuPackLevelDto {
  @IsInt() level!: number;
  @IsString() @MaxLength(16) unitCode!: string;
  @IsNumber() eaRatio!: number;
  @IsOptional() @IsString() @MaxLength(128) barcode?: string;
  @IsOptional() @IsNumber() length?: number;
  @IsOptional() @IsNumber() width?: number;
  @IsOptional() @IsNumber() height?: number;
  @IsOptional() @IsNumber() netWeight?: number;
  @IsOptional() @IsNumber() grossWeight?: number;
}

export class SkuPackagingConversionLevelDto {
  @IsOptional() @IsNumber() ratio?: number;
  @IsOptional() @IsString() fromUnit?: string;
  @IsOptional() @IsNumber() toQty?: number;
  @IsOptional() @IsString() toUnit?: string;
}

export class SkuPackagingConversionsDto {
  @IsOptional() @ValidateNested() @Type(() => SkuPackagingConversionLevelDto) level1?: SkuPackagingConversionLevelDto;
  @IsOptional() @ValidateNested() @Type(() => SkuPackagingConversionLevelDto) level2?: SkuPackagingConversionLevelDto;
  @IsOptional() @ValidateNested() @Type(() => SkuPackagingConversionLevelDto) level3?: SkuPackagingConversionLevelDto;
}

export class SkuBatchAttributeDto {
  @IsOptional() @IsString() @MaxLength(32) attrCode?: string;
  @IsOptional() @IsString() @MaxLength(64) attrName?: string;
  @IsOptional() @IsString() @MaxLength(32) attrType?: string;
  @IsOptional() @IsString() @MaxLength(128) controlRule?: string;
  @IsOptional() @IsBoolean() required?: boolean;
  @IsOptional() @IsBoolean() unique?: boolean;
  @IsOptional() @IsString() @MaxLength(16) status?: string;
}

export class SkuBarcodeRuleDto {
  @IsOptional() @IsString() @MaxLength(32) ruleCode?: string;
  @IsOptional() @IsString() @MaxLength(64) ruleName?: string;
  @IsOptional() @IsString() @MaxLength(32) barcodeType?: string;
  @IsOptional() @IsString() @MaxLength(128) encodingRule?: string;
  @IsOptional() @IsString() @MaxLength(16) symbology?: string;
  @IsOptional() @IsInt() length?: number;
  @IsOptional() @IsString() @MaxLength(16) prefix?: string;
  @IsOptional() @IsString() @MaxLength(16) suffix?: string;
  @IsOptional() @IsInt() serialDigits?: number;
  @IsOptional() @IsString() @MaxLength(8) checkDigit?: string;
  @IsOptional() @IsString() @MaxLength(32) generationMode?: string;
  @IsOptional() @IsString() @MaxLength(64) printTemplate?: string;
  @IsOptional() @IsString() @MaxLength(16) status?: string;
}

export class SkuQcSchemeDto {
  @IsOptional() @IsString() @MaxLength(32) schemeCode?: string;
  @IsOptional() @IsString() @MaxLength(64) schemeName?: string;
  @IsOptional() @IsString() @MaxLength(32) qcType?: string;
  @IsOptional() @IsString() @MaxLength(32) inspectionStandard?: string;
  @IsOptional() @IsString() @MaxLength(128) samplingRule?: string;
  @IsOptional() @IsNumber() samplingRate?: number;
  @IsOptional() @IsString() @MaxLength(32) samplingMethod?: string;
  @IsOptional() @IsString() inspectionItems?: string;
  @IsOptional() @IsString() acceptRule?: string;
  @IsOptional() @IsString() rejectRule?: string;
  @IsOptional() @IsString() @MaxLength(32) failProcess?: string;
  @IsOptional() @IsString() @MaxLength(16) status?: string;
}

export class SkuExtendedAttributesDto {
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => SkuUnitDto) auxiliaryUnits?: SkuUnitDto[];
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => SkuPackagingSpecDto) packagingSpecs?: SkuPackagingSpecDto[];
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => SkuBatchAttributeDto) batchAttributes?: SkuBatchAttributeDto[];
  @IsOptional() @ValidateNested() @Type(() => SkuBarcodeRuleDto) barcodeRule?: SkuBarcodeRuleDto;
  @IsOptional() @ValidateNested() @Type(() => SkuQcSchemeDto) qcScheme?: SkuQcSchemeDto;
  @IsOptional() @ValidateNested() @Type(() => SkuPackagingConversionsDto) packagingConversions?: SkuPackagingConversionsDto;
  @IsOptional() @IsBoolean() stockManaged?: boolean;
  @IsOptional() @IsBoolean() stackingManaged?: boolean;
  @IsOptional() @IsInt() stackingLayers?: number;
  @IsOptional() @IsString() stackingRemark?: string;
  @IsOptional() @IsString() @MaxLength(16) warningDaysUnit?: string;
  @IsOptional() @IsNumber() diameter?: number;
  @IsOptional() @IsString() widthUnit?: string;
  @IsOptional() @IsString() heightUnit?: string;
}

export class SkuDgAttributesDto {
  @IsOptional() @IsString() @MaxLength(16) unNo?: string;
  @IsOptional() @IsString() @MaxLength(32) casNo?: string;
  @IsOptional() @IsString() @MaxLength(32) flashPoint?: string;
  @IsOptional() @IsString() @MaxLength(8) pg?: string;
  @IsOptional() @IsString() @MaxLength(32) dgClass?: string;
  @IsOptional() @IsString() @MaxLength(32) ownerClass?: string;
  @IsOptional() @IsString() @MaxLength(32) subsidiaryRisk?: string;
  @IsOptional() @IsNumber() density?: number;
  @IsOptional() @IsString() @MaxLength(8) maxStockUnit?: string;
  @IsOptional() @IsString() @MaxLength(8) minStockUnit?: string;
  @IsOptional() @IsString() @MaxLength(32) acidBaseType?: string;
  @IsOptional() @IsString() @MaxLength(64) fireRisk?: string;
  @IsOptional() @IsString() fireFightingMeasures?: string;
  @IsOptional() @IsString() @MaxLength(256) subtitle?: string;
  @IsOptional() @IsString() @MaxLength(64) brand?: string;
  @IsOptional() @IsString() @MaxLength(64) goodsStatus?: string;
  @IsOptional() @IsString() @MaxLength(512) imageUrl?: string;
  @IsOptional() @IsString() @MaxLength(64) categoryLevel1?: string;
  @IsOptional() @IsString() @MaxLength(64) categoryLevel2?: string;
  @IsOptional() @IsString() @MaxLength(64) categoryLevel3?: string;
  @IsOptional() @IsBoolean() serialManaged?: boolean;
  @IsOptional() @IsInt() warningDays?: number;
  @IsOptional() @IsNumber() safetyStock?: number;
  @IsOptional() @IsString() @MaxLength(8) safetyStockUnit?: string;
  @IsOptional() @IsInt() pickPriority?: number;
  @IsOptional() @IsInt() putawayPriority?: number;
  @IsOptional() @IsString() forbiddenZones?: string;
  @IsOptional() @IsNumber() humidityMin?: number;
  @IsOptional() @IsNumber() humidityMax?: number;
  @IsOptional() @IsBoolean() isFragile?: boolean;
  @IsOptional() @IsBoolean() isValuable?: boolean;
  @IsOptional() @IsBoolean() isColdChain?: boolean;
  @IsOptional() @IsString() stackingRequirement?: string;
  @IsOptional() @IsNumber() length?: number;
  @IsOptional() @IsNumber() width?: number;
  @IsOptional() @IsNumber() height?: number;
  @IsOptional() @IsNumber() netWeight?: number;
  @IsOptional() @IsNumber() grossWeight?: number;
  @IsOptional() @IsString() @MaxLength(128) packagingSpec?: string;
  @IsOptional() @IsString() @MaxLength(128) cartonSpec?: string;
  @IsOptional() @IsString() @MaxLength(128) palletStandard?: string;
  @IsOptional() @IsNumber() costPrice?: number;
  @IsOptional() @IsNumber() salePrice?: number;
  @IsOptional() @IsNumber() taxRate?: number;
  @IsOptional() @IsString() @MaxLength(32) costMethod?: string;
  @IsOptional() @IsString() @MaxLength(64) companyEntity?: string;
  @IsOptional() @IsString() remark?: string;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => SkuExtendedAttributesDto) extendedAttributes?: SkuExtendedAttributesDto;
  @IsOptional() @IsString() @MaxLength(128) ghsCategory?: string;
  @IsOptional() @IsString() @MaxLength(256) psn?: string;
  @IsOptional() @IsString() @MaxLength(32) marinePollutant?: string;
  @IsOptional() @IsString() @MaxLength(32) organicInorganic?: string;
  @IsOptional() @IsNumber() reportThreshold?: number;
  @IsOptional() @IsString() @MaxLength(64) shanghaiRestrict?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(128) barcode?: string;
  @IsOptional() @IsString() @MaxLength(16) densityUnit?: string;
  @IsOptional() @IsString() @MaxLength(64) concentration?: string;
  @IsOptional() @IsString() @MaxLength(64) tankType?: string;
  @IsOptional() @IsString() @MaxLength(64) sadtSapt?: string;
  @IsOptional() @IsString() @MaxLength(32) item2828?: string;
  @IsOptional() @IsString() mixingTaboo?: string;
  @IsOptional() @IsString() @MaxLength(64) physicalForm?: string;
  @IsOptional() @IsString() otherAttrs?: string;
  @IsOptional() @IsBoolean() monitoredChemical?: boolean;
  @IsOptional() @IsBoolean() specialControlled?: boolean;
  @IsOptional() @IsBoolean() keySupervised?: boolean;
  @IsOptional() @IsBoolean() isMixture?: boolean;
  @IsOptional() @IsBoolean() explosivePrecursor?: boolean;
  @IsOptional() @IsBoolean() drugPrecursor?: boolean;
  @IsOptional() @IsBoolean() highlyToxic?: boolean;
  @IsOptional() @IsBoolean() isRepackaged?: boolean;
  @IsOptional() @IsString() @MaxLength(256) ghsHazardCategories?: string;
  @IsOptional() @IsString() @MaxLength(256) ghsHazardItems?: string;
  @IsOptional() @IsString() @MaxLength(256) ghsHazardClasses?: string;
  @IsOptional() @IsString() @MaxLength(64) pictogramCodes?: string;
  @IsOptional() @IsString() @MaxLength(128) pictogramNames?: string;
  @IsOptional() @IsString() @MaxLength(16) signalWord?: string;
  @IsOptional() @IsString() hStatements?: string;
  @IsOptional() @IsString() pStatements?: string;
  @IsOptional() @IsString() hazardSummary?: string;
  @IsOptional() @IsString() @MaxLength(32) boilingPoint?: string;
  @IsOptional() @IsNumber() criticalQty?: number;
  @IsOptional() @IsString() @MaxLength(64) storageZone?: string;
  @IsOptional() @IsString() storageConditions?: string;
  @IsOptional() @IsString() stackingLimit?: string;
  @IsOptional() @IsString() handlingRequirements?: string;
  @IsOptional() @IsString() ppeRequirements?: string;
  @IsOptional() @IsString() emergencyMeasures?: string;
  @IsOptional() @IsString() @MaxLength(512) msdsFileUrl?: string;
  @IsOptional() @IsString() @MaxLength(256) msdsFileName?: string;
  @IsOptional() @IsString() @MaxLength(32) msdsParseStatus?: string;
  @IsOptional() @IsString() @MaxLength(32) msdsRevisionDate?: string;
}

export class SkuBaseFieldsDto {
  @IsOptional() @IsString() @MaxLength(64) companyMaterialNo?: string;
  @IsOptional() @IsString() @MaxLength(64) mnemonicCode?: string;
  @IsOptional() @IsString() @MaxLength(64) cargoCategory?: string;
  @IsOptional() @IsBoolean() isChemical?: boolean;
  @IsOptional() @IsBoolean() isDangerousGoods?: boolean;
  @IsOptional() @IsIn(['DRAFT', 'SUBMITTED', 'APPROVED']) skuStatus?: string;
  @IsOptional() @IsBoolean() batchManaged?: boolean;
  @IsOptional() @IsBoolean() serialManaged?: boolean;
  @IsOptional() @IsBoolean() fifoManaged?: boolean;
  @IsOptional() @IsBoolean() temperatureManaged?: boolean;
  @IsOptional() @IsNumber() tempMin?: number;
  @IsOptional() @IsNumber() tempMax?: number;
  @IsOptional() @IsString() @MaxLength(16) tempUnit?: string;
  @IsOptional() @IsBoolean() expiryManaged?: boolean;
  @IsOptional() @IsIn(['天', '月', '年']) expiryUnit?: string;
  @IsOptional() @IsString() @MaxLength(16) weightUnit?: string;
  @IsOptional() @IsString() @MaxLength(16) volumeUnit?: string;
  @IsOptional() @IsString() @MaxLength(16) lengthUnit?: string;
  @IsOptional() @IsNumber() baseWeight?: number;
  @IsOptional() @IsNumber() baseVolume?: number;
  @IsOptional() @IsString() @MaxLength(128) dimensions?: string;
  @IsOptional() @IsString() @MaxLength(64) model?: string;
  @IsOptional() @IsString() @MaxLength(64) style?: string;
  @IsOptional() @IsString() @MaxLength(64) color?: string;
  @IsOptional() @IsString() @MaxLength(64) material?: string;
  @IsOptional() @IsNumber() maxStock?: number;
  @IsOptional() @IsNumber() minStock?: number;
  @IsOptional() @IsIn(['KG', '件']) maxStockUnit?: string;
  @IsOptional() @IsIn(['KG', '件']) minStockUnit?: string;
  @IsOptional() @IsString() @MaxLength(32) storageType?: string;
  @IsOptional() @IsString() @MaxLength(64) temperatureControlType?: string;
  @IsOptional() @IsInt() shelfLifeDays?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class CreateSkuDto extends SkuBaseFieldsDto {
  @IsUUID() ownerId!: string;
  @IsString() @MinLength(1) @MaxLength(64) materialNo!: string;
  @IsString() @MinLength(1) @MaxLength(128) barcode!: string;
  @IsString() @MinLength(1) @MaxLength(256) nameCn!: string;
  @IsString() @MinLength(1) @MaxLength(256) nameEn!: string;
  @IsOptional() @IsString() @MaxLength(128) spec?: string;
  @IsString() @MinLength(1) @MaxLength(32) unit!: string;
  @IsString() @MinLength(1) @MaxLength(8) cargoTypeCode!: string;
  @IsOptional() @IsString() @MaxLength(32) packagingTypeCode?: string;
  @IsOptional() @ValidateNested() @Type(() => SkuDgAttributesDto) dgAttributes?: SkuDgAttributesDto;
  @IsOptional() @ValidateNested() @Type(() => SkuExtendedAttributesDto) extendedAttributes?: SkuExtendedAttributesDto;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => SkuPackLevelDto) packLevels?: SkuPackLevelDto[];
}

export class UpdateSkuDto extends SkuBaseFieldsDto {
  @IsOptional() @IsString() @MaxLength(128) barcode?: string;
  @IsOptional() @IsString() @MaxLength(256) nameCn?: string;
  @IsOptional() @IsString() @MaxLength(256) nameEn?: string;
  @IsOptional() @IsString() @MaxLength(128) spec?: string;
  @IsOptional() @IsString() @MaxLength(32) unit?: string;
  @IsOptional() @IsString() @MaxLength(8) cargoTypeCode?: string;
  @IsOptional() @IsString() @MaxLength(32) packagingTypeCode?: string;
  @IsOptional() @ValidateNested() @Type(() => SkuDgAttributesDto) dgAttributes?: SkuDgAttributesDto;
  @IsOptional() @ValidateNested() @Type(() => SkuExtendedAttributesDto) extendedAttributes?: SkuExtendedAttributesDto;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => SkuPackLevelDto) packLevels?: SkuPackLevelDto[];
}

export class SkuQueryDto {
  @IsOptional() @IsUUID() ownerId?: string;
  @IsOptional() @IsString() materialNo?: string;
  @IsOptional() @IsString() companyMaterialNo?: string;
  @IsOptional() @IsString() nameCn?: string;
  @IsOptional() @IsString() nameEn?: string;
  @IsOptional() @IsString() mnemonicCode?: string;
  @IsOptional() @IsString() cargoCategory?: string;
  @IsOptional() @IsString() keyword?: string;
  @IsOptional() @IsIn(['DRAFT', 'SUBMITTED', 'APPROVED']) skuStatus?: string;
  @IsOptional() @IsString() brand?: string;
  @IsOptional() @IsString() goodsStatus?: string;
  @IsOptional() @IsUUID() customerId?: string;
}
