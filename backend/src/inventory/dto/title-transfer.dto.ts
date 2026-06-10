import { IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class TitleTransferDto {
  @IsUUID() inventoryId!: string;
  @IsUUID() fromOwnerId!: string;
  @IsUUID() toOwnerId!: string;
  @IsOptional() @IsUUID() customerId?: string;
  @IsNumber() @Min(0.000001) qty!: number;
  @IsOptional() @IsString() remark?: string;
}
