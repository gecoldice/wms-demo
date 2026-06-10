import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateRegionDto {
  @IsString() @MinLength(1) @MaxLength(32) code!: string;
  @IsString() @MinLength(1) @MaxLength(128) name!: string;
}

export class UpdateRegionDto {
  @IsOptional() @IsString() @MaxLength(128) name?: string;
}

export class CreateWarehouseDto {
  @IsUUID() regionId!: string;
  @IsString() @MinLength(1) @MaxLength(32) code!: string;
  @IsString() @MinLength(1) @MaxLength(128) name!: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateWarehouseDto {
  @IsOptional() @IsString() @MaxLength(128) name?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class CreateCompartmentDto {
  @IsUUID() warehouseId!: string;
  @IsString() @MinLength(1) @MaxLength(32) code!: string;
  @IsString() @MinLength(1) @MaxLength(128) name!: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() billingMode?: string;
  @IsOptional() @IsInt() palletCapacity?: number;
  @IsOptional() @IsNumber() maxStorageTons?: number;
  @IsOptional() @IsNumber() areaSqm?: number;
  @IsOptional() @IsString() temperatureType?: string;
  @IsOptional() @IsNumber() requiredTemperature?: number;
  @IsOptional() @IsString() hazardStorageType?: string;
  @IsOptional() @IsString() storageType?: string;
  @IsOptional() @IsString() fireRisk?: string;
  @IsOptional() @IsString() fireFightingMeasures?: string;
  @IsOptional() @IsString() ghsCategory?: string;
  @IsOptional() qualifications?: unknown;
  @IsOptional() @IsString() managerName?: string;
  @IsOptional() @IsString() managerPhone?: string;
  @IsOptional() @IsString() managerEmail?: string;
  @IsOptional() @IsString() operationTeam?: string;
  @IsOptional() @IsString() equipment?: string;
  @IsOptional() @IsString() marketNature?: string;
  @IsOptional() @IsString() marketPosition?: string;
  @IsOptional() @IsBoolean() isYard?: boolean;
  @IsOptional() @IsNumber() warehouseAreaSqm?: number;
  @IsOptional() @IsNumber() yardAreaSqm?: number;
  @IsOptional() @IsString() specialServices?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateCompartmentDto {
  @IsOptional() @IsString() @MaxLength(128) name?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() billingMode?: string;
  @IsOptional() @IsInt() palletCapacity?: number;
  @IsOptional() @IsNumber() maxStorageTons?: number;
  @IsOptional() @IsNumber() areaSqm?: number;
  @IsOptional() @IsString() temperatureType?: string;
  @IsOptional() @IsNumber() requiredTemperature?: number;
  @IsOptional() @IsString() hazardStorageType?: string;
  @IsOptional() @IsString() storageType?: string;
  @IsOptional() @IsString() fireRisk?: string;
  @IsOptional() @IsString() fireFightingMeasures?: string;
  @IsOptional() @IsString() ghsCategory?: string;
  @IsOptional() qualifications?: unknown;
  @IsOptional() @IsString() managerName?: string;
  @IsOptional() @IsString() managerPhone?: string;
  @IsOptional() @IsString() managerEmail?: string;
  @IsOptional() @IsString() operationTeam?: string;
  @IsOptional() @IsString() equipment?: string;
  @IsOptional() @IsString() marketNature?: string;
  @IsOptional() @IsString() marketPosition?: string;
  @IsOptional() @IsBoolean() isYard?: boolean;
  @IsOptional() @IsNumber() warehouseAreaSqm?: number;
  @IsOptional() @IsNumber() yardAreaSqm?: number;
  @IsOptional() @IsString() specialServices?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class CreateZoneDto {
  @IsUUID() compartmentId!: string;
  @IsOptional() @IsString() @MaxLength(32) code?: string;
  @IsOptional() @IsString() @MaxLength(64) name?: string;
  @IsString() @MinLength(1) @MaxLength(32) zoneType!: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateZoneDto {
  @IsOptional() @IsString() @MaxLength(64) name?: string;
  @IsOptional() @IsString() @MaxLength(32) zoneType?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class CreateLocationDto {
  @IsUUID() zoneId!: string;
  @IsUUID() compartmentId!: string;
  @IsOptional() @IsString() @MaxLength(64) code?: string;
  @IsOptional() @IsString() @MaxLength(16) aisle?: string;
  @IsOptional() @IsString() @MaxLength(16) bay?: string;
  @IsOptional() @IsString() @MaxLength(16) level?: string;
  @IsOptional() @IsNumber() maxWeightKg?: number;
  @IsOptional() @IsNumber() maxVolumeCbm?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsBoolean() isLocked?: boolean;
  @IsOptional() @IsString() @MaxLength(256) remark?: string;
}

export class BulkCreateLocationsDto {
  @IsUUID() zoneId!: string;
  @IsUUID() compartmentId!: string;
  @IsArray() @IsString({ each: true }) codes!: string[];
}

export class UpdateLocationDto {
  @IsOptional() @IsString() @MaxLength(16) aisle?: string;
  @IsOptional() @IsString() @MaxLength(16) bay?: string;
  @IsOptional() @IsString() @MaxLength(16) level?: string;
  @IsOptional() @IsNumber() maxWeightKg?: number;
  @IsOptional() @IsNumber() maxVolumeCbm?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsBoolean() isLocked?: boolean;
  @IsOptional() @IsString() @MaxLength(256) remark?: string;
}

export class OrgTreeQueryDto {
  @IsOptional() @IsUUID() regionId?: string;
  @IsOptional() @IsUUID() warehouseId?: string;
}
