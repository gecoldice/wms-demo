import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';

const NON_ALLOCATABLE_OVERRIDE = new Set([
  'BLOCK',
  'QUARANTINE',
  'PENDING_QC',
  'PENDING',
  'ISOLATION',
]);

@Injectable()
export class GoodsStatusValidator {
  constructor(private readonly prisma: PrismaService) {}

  async assertExists(code: string): Promise<{ code: string; allocatable: boolean }> {
    const row = await this.prisma.dictGoodsStatus.findUnique({
      where: { code },
    });
    if (!row) {
      throw new BadRequestException(`货物状态不存在: ${code}`);
    }
    return { code: row.code, allocatable: row.allocatable };
  }

  async validate(
    code: string,
    options?: { requireAllocatable?: boolean },
  ): Promise<void> {
    const row = await this.assertExists(code);
    if (options?.requireAllocatable && !this.isAllocatable(row.code, row.allocatable)) {
      throw new BadRequestException(
        `货物状态「${row.code}」不可用于出库分配/扣减`,
      );
    }
  }

  isAllocatable(code: string, dictAllocatable: boolean): boolean {
    if (NON_ALLOCATABLE_OVERRIDE.has(code)) return false;
    return dictAllocatable;
  }
}
