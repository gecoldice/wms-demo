import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateOwnerDto {
  @IsString() @MinLength(1) @MaxLength(32) code!: string;
  @IsString() @MinLength(1) @MaxLength(128) name!: string;
  @IsOptional() @IsString() @MaxLength(32) defaultGoodsStatus?: string;
  @IsOptional() billingConfig?: unknown;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateOwnerDto {
  @IsOptional() @IsString() @MaxLength(128) name?: string;
  @IsOptional() @IsString() @MaxLength(32) defaultGoodsStatus?: string;
  @IsOptional() billingConfig?: unknown;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class CreateSupplierDto {
  @IsUUID() ownerId!: string;
  @IsString() @MinLength(1) @MaxLength(32) code!: string;
  @IsString() @MinLength(1) @MaxLength(128) name!: string;
  @IsOptional() @IsString() contact?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateSupplierDto {
  @IsOptional() @IsString() @MaxLength(128) name?: string;
  @IsOptional() @IsString() contact?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class CreateCustomerDto {
  @IsUUID() ownerId!: string;
  @IsString() @MinLength(1) @MaxLength(32) code!: string;
  @IsString() @MinLength(1) @MaxLength(128) name!: string;
  @IsOptional() @IsString() contact?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateCustomerDto {
  @IsOptional() @IsString() @MaxLength(128) name?: string;
  @IsOptional() @IsString() contact?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
