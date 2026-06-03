import { IsNotEmpty, IsObject, IsOptional } from 'class-validator';

export class UpsertMasterConfigDto {
  @IsNotEmpty()
  value!: unknown;
}

export class BulkUpsertMasterConfigDto {
  @IsObject()
  entries!: Record<string, unknown>;
}

export class MasterConfigQueryDto {
  @IsOptional()
  prefix?: string;
}
