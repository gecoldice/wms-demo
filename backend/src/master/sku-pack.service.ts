import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';

export interface SkuPackLevelInput {
  level: number;
  unitCode: string;
  eaRatio: number;
  barcode?: string;
  length?: number;
  width?: number;
  height?: number;
  netWeight?: number;
  grossWeight?: number;
}

@Injectable()
export class SkuPackService {
  constructor(private readonly prisma: PrismaService) {}

  async listBySku(skuId: string) {
    return this.prisma.skuPackLevel.findMany({
      where: { skuId },
      orderBy: { level: 'asc' },
    });
  }

  async syncPackLevels(skuId: string, levels: SkuPackLevelInput[] | undefined, tx?: Prisma.TransactionClient) {
    const client = tx ?? this.prisma;
    await client.skuPackLevel.deleteMany({ where: { skuId } });
    if (!levels?.length) return [];
    const rows = levels
      .filter((l) => l.unitCode?.trim() && Number(l.eaRatio) > 0)
      .map((l) => ({
        skuId,
        level: l.level,
        unitCode: l.unitCode.trim().toUpperCase(),
        eaRatio: new Prisma.Decimal(l.eaRatio),
        barcode: l.barcode?.trim() || null,
        length: l.length != null ? new Prisma.Decimal(l.length) : null,
        width: l.width != null ? new Prisma.Decimal(l.width) : null,
        height: l.height != null ? new Prisma.Decimal(l.height) : null,
        netWeight: l.netWeight != null ? new Prisma.Decimal(l.netWeight) : null,
        grossWeight: l.grossWeight != null ? new Prisma.Decimal(l.grossWeight) : null,
      }));
    if (!rows.length) return [];
    await client.skuPackLevel.createMany({ data: rows });
    return client.skuPackLevel.findMany({ where: { skuId }, orderBy: { level: 'asc' } });
  }

  async convertUnit(skuId: string, qty: number, fromUnit: string, toUnit: string) {
    if (!Number.isFinite(qty) || qty < 0) {
      throw new BadRequestException('数量无效');
    }
    const from = fromUnit.trim().toUpperCase();
    const to = toUnit.trim().toUpperCase();
    if (from === to) return { qty, eaQty: await this.toEa(skuId, qty, from) };

    const eaQty = await this.toEa(skuId, qty, from);
    const resultQty = await this.fromEa(skuId, eaQty, to);
    return { qty: resultQty, eaQty, fromUnit: from, toUnit: to };
  }

  async toEa(skuId: string, qty: number, unitCode: string) {
    const code = unitCode.trim().toUpperCase();
    if (code === 'EA') return qty;
    const level = await this.findLevel(skuId, code);
    return qty * Number(level.eaRatio);
  }

  async fromEa(skuId: string, eaQty: number, unitCode: string) {
    const code = unitCode.trim().toUpperCase();
    if (code === 'EA') return eaQty;
    const level = await this.findLevel(skuId, code);
    const ratio = Number(level.eaRatio);
    if (!ratio) throw new BadRequestException(`包装单位 ${code} 换算比无效`);
    return eaQty / ratio;
  }

  async findByBarcode(skuId: string, barcode: string) {
    const code = barcode.trim();
    if (!code) return null;
    return this.prisma.skuPackLevel.findFirst({
      where: { skuId, barcode: code },
    });
  }

  /** 在多个 SKU 中按包装条码查找（PDA 扫码收货） */
  async findByBarcodeAmongSkus(skuIds: string[], barcode: string) {
    const code = barcode.trim();
    if (!code || !skuIds.length) return null;
    return this.prisma.skuPackLevel.findFirst({
      where: { skuId: { in: skuIds }, barcode: code },
    });
  }

  private async findLevel(skuId: string, unitCode: string) {
    const level = await this.prisma.skuPackLevel.findFirst({
      where: { skuId, unitCode },
    });
    if (!level) {
      throw new BadRequestException(`SKU 未配置包装单位「${unitCode}」`);
    }
    return level;
  }
}
